import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import type { Response } from 'express';
import { Observable, from, of } from 'rxjs';
import { catchError, mergeMap, tap } from 'rxjs/operators';
import { DbService } from '../db/db.service';
import { ApiError, ReplayedError, errors } from './errors';
import { sha256 } from './crypto';
import { newId } from './ids';
import { clientIp, type PayLabRequest } from './context';

/**
 * Idempotency for POST /v1 requests. The first response for an Idempotency-Key
 * is stored for 24 hours and replayed for retries with the same body.
 */
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(private readonly db: DbService) {}

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = ctx.switchToHttp().getRequest<PayLabRequest>();
    const res = ctx.switchToHttp().getResponse<Response>();
    const key = req.header('idempotency-key');
    if (req.method !== 'POST' || !key || !req.api) return next.handle();
    if (key.length > 255) throw errors.invalid('idempotency_key_too_long', 'Idempotency-Key can be at most 255 characters.');

    const { businessId, mode } = req.api;
    const hash = sha256(`${req.method} ${req.path} ${JSON.stringify(req.body ?? {})}`);

    const claim = async () => {
      await this.db.query(`DELETE FROM idempotency_keys WHERE business_id = $1 AND mode = $2 AND key = $3 AND created_at < now() - interval '24 hours'`, [businessId, mode, key]);
      const inserted = await this.db.one(
        `INSERT INTO idempotency_keys (business_id, mode, key, request_hash, state) VALUES ($1,$2,$3,$4,'processing')
         ON CONFLICT DO NOTHING RETURNING key`,
        [businessId, mode, key, hash],
      );
      if (inserted) return null;
      const prev = await this.db.one<{ request_hash: string; state: string; status_code: number; response: unknown }>(
        'SELECT request_hash, state, status_code, response FROM idempotency_keys WHERE business_id = $1 AND mode = $2 AND key = $3',
        [businessId, mode, key],
      );
      if (!prev) return null;
      if (prev.request_hash !== hash) throw errors.conflict('idempotency_key_reused', 'This Idempotency-Key was already used with a different request.');
      if (prev.state === 'processing') throw errors.conflict('request_in_progress', 'A request with this Idempotency-Key is still running. Retry shortly.');
      return prev;
    };

    const save = (status: number, body: unknown) =>
      this.db.query(`UPDATE idempotency_keys SET state = 'completed', status_code = $4, response = $5 WHERE business_id = $1 AND mode = $2 AND key = $3`, [
        businessId, mode, key, status, JSON.stringify(body),
      ]);
    const release = () => this.db.query('DELETE FROM idempotency_keys WHERE business_id = $1 AND mode = $2 AND key = $3', [businessId, mode, key]);

    return from(claim()).pipe(
      mergeMap((prev) => {
        if (prev) {
          res.status(prev.status_code);
          res.setHeader('Idempotent-Replayed', 'true');
          if (prev.status_code >= 400) throw new ReplayedError(prev.status_code, prev.response);
          return of(prev.response);
        }
        return next.handle().pipe(
          mergeMap((body) => from(save(res.statusCode, body)).pipe(mergeMap(() => of(body)))),
          catchError((err) => {
            // Store client errors so retries see the same answer; let server errors be retried.
            const work = err instanceof ApiError && err.status < 500
              ? save(err.status, { error: { type: err.type, code: err.code, message: err.message, param: err.param ?? null } })
              : release();
            return from(work).pipe(mergeMap(() => { throw err; }));
          }),
        );
      }),
    );
  }
}

/** Writes one row per /v1 request for the dashboard's API logs. */
@Injectable()
export class RequestLogInterceptor implements NestInterceptor {
  constructor(private readonly db: DbService) {}

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = ctx.switchToHttp().getRequest<PayLabRequest>();
    const res = ctx.switchToHttp().getResponse<Response>();
    const start = Date.now();
    const write = (status: number) => {
      if (!req.api) return;
      this.db
        .query('INSERT INTO api_request_logs (id, business_id, mode, method, path, status, duration_ms, ip) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)', [
          req.id ?? newId('req'), req.api.businessId, req.api.mode, req.method, req.originalUrl.split('?')[0], status, Date.now() - start, clientIp(req),
        ])
        .catch(() => undefined);
    };
    return next.handle().pipe(
      tap(() => write(res.statusCode)),
      catchError((err) => {
        write(err instanceof ApiError ? err.status : typeof err?.getStatus === 'function' ? err.getStatus() : 500);
        throw err;
      }),
    );
  }
}
