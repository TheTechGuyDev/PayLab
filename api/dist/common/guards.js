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
exports.SessionGuard = exports.Roles = exports.ROLES = exports.ApiKeyGuard = void 0;
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const jwt_1 = require("@nestjs/jwt");
const keys_service_1 = require("../keys/keys.service");
const db_service_1 = require("../db/db.service");
const errors_1 = require("./errors");
const context_1 = require("./context");
function bearer(req) {
    const h = req.headers.authorization;
    if (!h)
        return null;
    const [scheme, token] = h.split(' ');
    return scheme?.toLowerCase() === 'bearer' && token ? token.trim() : null;
}
/** /v1 routes: secret API key. Sets req.api. */
let ApiKeyGuard = class ApiKeyGuard {
    keys;
    constructor(keys) {
        this.keys = keys;
    }
    async canActivate(ctx) {
        const req = ctx.switchToHttp().getRequest();
        const token = bearer(req);
        if (!token)
            throw errors_1.errors.auth('missing_api_key', 'Add your secret key: Authorization: Bearer sk_test_...');
        const key = await this.keys.authenticate(token, (0, context_1.clientIp)(req));
        if (key.kind !== 'secret')
            throw errors_1.errors.forbidden('public_key_not_allowed', 'Public keys can only open checkout. Use your secret key on your server.');
        req.api = { businessId: key.businessId, mode: key.mode, keyId: key.keyId };
        return true;
    }
};
exports.ApiKeyGuard = ApiKeyGuard;
exports.ApiKeyGuard = ApiKeyGuard = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [keys_service_1.KeysService])
], ApiKeyGuard);
exports.ROLES = 'roles';
/** Restrict a dashboard route to certain roles. */
const Roles = (...roles) => (0, common_1.SetMetadata)(exports.ROLES, roles);
exports.Roles = Roles;
/** /dashboard routes: signed session token from /auth/login. Sets req.session. */
let SessionGuard = class SessionGuard {
    jwt;
    db;
    reflector;
    constructor(jwt, db, reflector) {
        this.jwt = jwt;
        this.db = db;
        this.reflector = reflector;
    }
    async canActivate(ctx) {
        const req = ctx.switchToHttp().getRequest();
        const token = bearer(req);
        if (!token)
            throw errors_1.errors.auth('not_signed_in', 'Sign in to continue.');
        let claims;
        try {
            claims = await this.jwt.verifyAsync(token);
        }
        catch {
            throw errors_1.errors.auth('session_expired', 'Your session has expired. Sign in again.');
        }
        if (claims.purpose !== 'session')
            throw errors_1.errors.auth('not_signed_in', 'Finish two-factor sign-in first.');
        const m = await this.db.one('SELECT role FROM memberships WHERE user_id = $1 AND business_id = $2', [claims.sub, claims.bid]);
        if (!m)
            throw errors_1.errors.auth('not_signed_in', 'You no longer have access to this business.');
        const allowed = this.reflector.getAllAndOverride(exports.ROLES, [ctx.getHandler(), ctx.getClass()]);
        if (allowed && !allowed.includes(m.role))
            throw errors_1.errors.forbidden('role_not_allowed', `Your role (${m.role}) cannot do this.`);
        req.session = { userId: claims.sub, businessId: claims.bid, role: m.role };
        return true;
    }
};
exports.SessionGuard = SessionGuard;
exports.SessionGuard = SessionGuard = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [jwt_1.JwtService,
        db_service_1.DbService,
        core_1.Reflector])
], SessionGuard);
//# sourceMappingURL=guards.js.map