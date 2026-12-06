"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.RequestLogInterceptor = exports.IdempotencyInterceptor = void 0;
const common_1 = require("@nestjs/common");
const rxjs_1 = require("rxjs");
const operators_1 = require("rxjs/operators");
const db_service_1 = require("../db/db.service");
const errors_1 = require("./errors");
const crypto_1 = require("./crypto");
const ids_1 = require("./ids");
const context_1 = require("./context");
/**
 * Idempotency for POST /v1 requests. The first response for an Idempotency-Key
 * is stored for 24 hours and replayed for retries with the same body.
 */
let IdempotencyInterceptor = class IdempotencyInterceptor {
    db;
    constructor(db) {
        this.db = db;
    }
    intercept(ctx, next) {
        const req = ctx.switchToHttp().getRequest();
        const res = ctx.switchToHttp().getResponse();
        const key = req.header('idempotency-key');
        if (req.method !== 'POST' || !key || !req.api)
            return next.handle();
        if (key.length > 255)
            throw errors_1.errors.invalid('idempotency_key_too_long', 'Idempotency-Key can be at most 255 characters.');
        const { businessId, mode } = req.api;
        const hash = (0, crypto_1.sha256)(`${req.method} ${req.path} ${JSON.stringify(req.body ?? {})}`);
        const claim = async () => {
            await this.db.query(`DELETE FROM idempotency_keys WHERE business_id = $1 AND mode = $2 AND key = $3 AND created_at < now() - interval '24 hours'`, [businessId, mode, key]);
            const inserted = await this.db.one(`INSERT INTO idempotency_keys (business_id, mode, key, request_hash, state) VALUES ($1,$2,$3,$4,'processing')
         ON CONFLICT DO NOTHING RETURNING key`, [businessId, mode, key, hash]);
            if (inserted)
                return null;
            const prev = await this.db.one('SELECT request_hash, state, status_code, response FROM idempotency_keys WHERE business_id = $1 AND mode = $2 AND key = $3', [businessId, mode, key]);
            if (!prev)
                return null;
            if (prev.request_hash !== hash)
                throw errors_1.errors.conflict('idempotency_key_reused', 'This Idempotency-Key was already used with a different request.');
            if (prev.state === 'processing')
                throw errors_1.errors.conflict('request_in_progress', 'A request with this Idempotency-Key is still running. Retry shortly.');
            return prev;
        };
        const save = (status, body) => this.db.query(`UPDATE idempotency_keys SET state = 'completed', status_code = $4, response = $5 WHERE business_id = $1 AND mode = $2 AND key = $3`, [
            businessId, mode, key, status, JSON.stringify(body),
        ]);
        const release = () => this.db.query('DELETE FROM idempotency_keys WHERE business_id = $1 AND mode = $2 AND key = $3', [businessId, mode, key]);
        return (0, rxjs_1.from)(claim()).pipe((0, operators_1.mergeMap)((prev) => {
            if (prev) {
                res.status(prev.status_code);
                res.setHeader('Idempotent-Replayed', 'true');
                if (prev.status_code >= 400)
                    throw new errors_1.ReplayedError(prev.status_code, prev.response);
                return (0, rxjs_1.of)(prev.response);
            }
            return next.handle().pipe((0, operators_1.mergeMap)((body) => (0, rxjs_1.from)(save(res.statusCode, body)).pipe((0, operators_1.mergeMap)(() => (0, rxjs_1.of)(body)))), (0, operators_1.catchError)((err) => {
                // Store client errors so retries see the same answer; let server errors be retried.
                const work = err instanceof errors_1.ApiError && err.status < 500
                    ? save(err.status, { error: { type: err.type, code: err.code, message: err.message, param: err.param ?? null } })
                    : release();
                return (0, rxjs_1.from)(work).pipe((0, operators_1.mergeMap)(() => { throw err; }));
            }));
        }));
    }
};
exports.IdempotencyInterceptor = IdempotencyInterceptor;
exports.IdempotencyInterceptor = IdempotencyInterceptor = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [db_service_1.DbService])
], IdempotencyInterceptor);
/** Writes one row per /v1 request for the dashboard's API logs. */
let RequestLogInterceptor = class RequestLogInterceptor {
    db;
    constructor(db) {
        this.db = db;
    }
    intercept(ctx, next) {
        const req = ctx.switchToHttp().getRequest();
        const res = ctx.switchToHttp().getResponse();
        const start = Date.now();
        const write = (status) => {
            if (!req.api)
                return;
            this.db
                .query('INSERT INTO api_request_logs (id, business_id, mode, method, path, status, duration_ms, ip) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)', [
                req.id ?? (0, ids_1.newId)('req'), req.api.businessId, req.api.mode, req.method, req.originalUrl.split('?')[0], status, Date.now() - start, (0, context_1.clientIp)(req),
            ])
                .catch(() => undefined);
        };
        return next.handle().pipe((0, operators_1.tap)(() => write(res.statusCode)), (0, operators_1.catchError)((err) => {
            write(err instanceof errors_1.ApiError ? err.status : typeof err?.getStatus === 'function' ? err.getStatus() : 500);
            throw err;
        }));
    }
};
exports.RequestLogInterceptor = RequestLogInterceptor;
exports.RequestLogInterceptor = RequestLogInterceptor = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [db_service_1.DbService])
], RequestLogInterceptor);
//# sourceMappingURL=interceptors.js.map