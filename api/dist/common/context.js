"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Session = exports.Api = void 0;
exports.requestId = requestId;
exports.clientIp = clientIp;
const common_1 = require("@nestjs/common");
const ids_1 = require("./ids");
function requestId(req, res, next) {
    const id = (0, ids_1.newId)('req');
    req.id = id;
    res.setHeader('X-Request-Id', id);
    next();
}
exports.Api = (0, common_1.createParamDecorator)((_, ctx) => ctx.switchToHttp().getRequest().api);
exports.Session = (0, common_1.createParamDecorator)((_, ctx) => ctx.switchToHttp().getRequest().session);
function clientIp(req) {
    return req.headers['fly-client-ip'] ?? req.ip ?? '';
}
//# sourceMappingURL=context.js.map