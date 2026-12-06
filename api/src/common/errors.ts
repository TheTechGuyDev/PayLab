import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { ThrottlerException } from '@nestjs/throttler';

export type ErrorType =
  | 'invalid_request'
  | 'authentication_error'
  | 'permission_error'
  | 'not_found'
  | 'conflict'
  | 'unprocessable'
  | 'rate_limit'
  | 'api_error';

const statusFor: Record<ErrorType, number> = {
  invalid_request: 400,
  authentication_error: 401,
  permission_error: 403,
  not_found: 404,
  conflict: 409,
  unprocessable: 422,
  rate_limit: 429,
  api_error: 500,
};

/** The one error type the API throws. Rendered as { error: { type, code, message, param, request_id } }. */
export class ApiError extends Error {
  constructor(
    readonly type: ErrorType,
    readonly code: string,
    message: string,
    readonly param?: string,
  ) {
    super(message);
  }
  get status() {
    return statusFor[this.type];
  }
}

/** A stored error response replayed for a retried Idempotency-Key. */
export class ReplayedError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    super('replayed');
  }
}

export const errors = {
  invalid: (code: string, message: string, param?: string) => new ApiError('invalid_request', code, message, param),
  auth: (code: string, message: string) => new ApiError('authentication_error', code, message),
  forbidden: (code: string, message: string) => new ApiError('permission_error', code, message),
  notFound: (code: string, message: string) => new ApiError('not_found', code, message),
  conflict: (code: string, message: string) => new ApiError('conflict', code, message),
  unprocessable: (code: string, message: string, param?: string) => new ApiError('unprocessable', code, message, param),
};

@Catch()
export class ApiErrorFilter implements ExceptionFilter {
  private readonly log = new Logger('Error');

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request & { id?: string }>();
    const request_id = req.id;

    let status = 500;
    let body: Record<string, unknown>;

    if (exception instanceof ReplayedError) {
      res.status(exception.status).setHeader('Idempotent-Replayed', 'true');
      res.json(exception.body);
      return;
    }
    if (exception instanceof ApiError) {
      status = exception.status;
      body = { type: exception.type, code: exception.code, message: exception.message, param: exception.param ?? null };
    } else if (exception instanceof ThrottlerException) {
      status = 429;
      body = { type: 'rate_limit', code: 'too_many_requests', message: 'Too many requests. Slow down and retry after a moment.', param: null };
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const r = exception.getResponse() as { message?: string | string[] } | string;
      const msg = typeof r === 'string' ? r : Array.isArray(r.message) ? r.message[0] : r.message ?? exception.message;
      const type: ErrorType = status === 404 ? 'not_found' : status === 401 ? 'authentication_error' : status === 403 ? 'permission_error' : status >= 500 ? 'api_error' : 'invalid_request';
      const code = status === 404 ? 'route_not_found' : status === 400 ? 'invalid_param' : HttpStatus[status]?.toLowerCase() ?? 'error';
      const param = typeof msg === 'string' ? msg.split(' ')[0] : null;
      body = { type, code, message: msg, param: status === 400 ? param : null };
    } else {
      this.log.error(exception instanceof Error ? exception.stack : String(exception));
      body = { type: 'api_error', code: 'internal_error', message: 'Something went wrong on our side. It is safe to retry with the same Idempotency-Key.', param: null };
    }

    res.status(status).json({ error: { ...body, request_id } });
  }
}
