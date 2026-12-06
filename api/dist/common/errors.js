"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ApiErrorFilter = exports.errors = exports.ReplayedError = exports.ApiError = void 0;
const common_1 = require("@nestjs/common");
const throttler_1 = require("@nestjs/throttler");
const statusFor = {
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
class ApiError extends Error {
    type;
    code;
    param;
    constructor(type, code, message, param) {
        super(message);
        this.type = type;
        this.code = code;
        this.param = param;
    }
    get status() {
        return statusFor[this.type];
    }
}
exports.ApiError = ApiError;
/** A stored error response replayed for a retried Idempotency-Key. */
class ReplayedError extends Error {
    status;
    body;
    constructor(status, body) {
        super('replayed');
        this.status = status;
        this.body = body;
    }
}
exports.ReplayedError = ReplayedError;
exports.errors = {
    invalid: (code, message, param) => new ApiError('invalid_request', code, message, param),
    auth: (code, message) => new ApiError('authentication_error', code, message),
    forbidden: (code, message) => new ApiError('permission_error', code, message),
    notFound: (code, message) => new ApiError('not_found', code, message),
    conflict: (code, message) => new ApiError('conflict', code, message),
    unprocessable: (code, message, param) => new ApiError('unprocessable', code, message, param),
};
let ApiErrorFilter = class ApiErrorFilter {
    log = new common_1.Logger('Error');
    catch(exception, host) {
        const ctx = host.switchToHttp();
        const res = ctx.getResponse();
        const req = ctx.getRequest();
        const request_id = req.id;
        let status = 500;
        let body;
        if (exception instanceof ReplayedError) {
            res.status(exception.status).setHeader('Idempotent-Replayed', 'true');
            res.json(exception.body);
            return;
        }
        if (exception instanceof ApiError) {
            status = exception.status;
            body = { type: exception.type, code: exception.code, message: exception.message, param: exception.param ?? null };
        }
        else if (exception instanceof throttler_1.ThrottlerException) {
            status = 429;
            body = { type: 'rate_limit', code: 'too_many_requests', message: 'Too many requests. Slow down and retry after a moment.', param: null };
        }
        else if (exception instanceof common_1.HttpException) {
            status = exception.getStatus();
            const r = exception.getResponse();
            const msg = typeof r === 'string' ? r : Array.isArray(r.message) ? r.message[0] : r.message ?? exception.message;
            const type = status === 404 ? 'not_found' : status === 401 ? 'authentication_error' : status === 403 ? 'permission_error' : status >= 500 ? 'api_error' : 'invalid_request';
            const code = status === 404 ? 'route_not_found' : status === 400 ? 'invalid_param' : common_1.HttpStatus[status]?.toLowerCase() ?? 'error';
            const param = typeof msg === 'string' ? msg.split(' ')[0] : null;
            body = { type, code, message: msg, param: status === 400 ? param : null };
        }
        else {
            this.log.error(exception instanceof Error ? exception.stack : String(exception));
            body = { type: 'api_error', code: 'internal_error', message: 'Something went wrong on our side. It is safe to retry with the same Idempotency-Key.', param: null };
        }
        res.status(status).json({ error: { ...body, request_id } });
    }
};
exports.ApiErrorFilter = ApiErrorFilter;
exports.ApiErrorFilter = ApiErrorFilter = __decorate([
    (0, common_1.Catch)()
], ApiErrorFilter);
//# sourceMappingURL=errors.js.map