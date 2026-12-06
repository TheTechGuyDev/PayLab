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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DashboardController = void 0;
const common_1 = require("@nestjs/common");
const class_validator_1 = require("class-validator");
const auth_service_1 = require("../auth/auth.service");
const auth_dto_1 = require("../auth/auth.dto");
const keys_service_1 = require("../keys/keys.service");
const ledger_service_1 = require("../ledger/ledger.service");
const db_service_1 = require("../db/db.service");
const audit_service_1 = require("../common/audit.service");
const guards_1 = require("../common/guards");
const context_1 = require("../common/context");
const errors_1 = require("../common/errors");
const config_1 = require("../config");
class IpAllowlistDto {
    ips;
}
__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(20),
    (0, class_validator_1.IsIP)(undefined, { each: true }),
    __metadata("design:type", Array)
], IpAllowlistDto.prototype, "ips", void 0);
function parseMode(m) {
    if (m !== 'test' && m !== 'live')
        throw errors_1.errors.invalid('invalid_mode', 'Mode must be test or live.', 'mode');
    return m;
}
/** Endpoints used by the merchant dashboard (signed-in users, not API keys). */
let DashboardController = class DashboardController {
    auth;
    keys;
    ledger;
    db;
    audit;
    constructor(auth, keys, ledger, db, audit) {
        this.auth = auth;
        this.keys = keys;
        this.ledger = ledger;
        this.db = db;
        this.audit = audit;
    }
    me(s) {
        return this.auth.me(s.userId, s.businessId);
    }
    twoFactorSetup(s) {
        return this.auth.startTwoFactorSetup(s.userId);
    }
    twoFactorEnable(s, dto, req) {
        return this.auth.enableTwoFactor(s.userId, s.businessId, dto.code, (0, context_1.clientIp)(req));
    }
    listKeys(s) {
        return this.keys.list(s.businessId).then((data) => ({ data }));
    }
    async rollKeys(s, modeParam, req) {
        const mode = parseMode(modeParam);
        if (mode === 'live')
            await this.assertLive(s.businessId);
        const issued = await this.keys.issue(s.businessId, mode);
        await this.audit.record({ actorType: 'user', actorId: s.userId, businessId: s.businessId, action: 'api_keys.rolled', target: mode, ip: (0, context_1.clientIp)(req) });
        return issued;
    }
    async ipAllowlist(s, modeParam, dto, req) {
        const mode = parseMode(modeParam);
        await this.keys.setIpAllowlist(s.businessId, mode, dto.ips);
        await this.audit.record({ actorType: 'user', actorId: s.userId, businessId: s.businessId, action: 'api_keys.ip_allowlist_changed', target: mode, ip: (0, context_1.clientIp)(req), details: { ips: dto.ips } });
        return { mode, ip_allowlist: dto.ips };
    }
    balance(s, modeParam) {
        return this.ledger.balances(s.businessId, parseMode(modeParam));
    }
    async logs(s, modeParam) {
        const data = await this.db.query(`SELECT id, method, path, status, duration_ms, created_at FROM api_request_logs
        WHERE business_id = $1 AND mode = $2 ORDER BY created_at DESC LIMIT 100`, [s.businessId, parseMode(modeParam)]);
        return { data };
    }
    async assertLive(businessId) {
        const b = await this.db.one('SELECT live_enabled FROM businesses WHERE id = $1', [businessId]);
        if (!config_1.config.liveModeEnabled || !b?.live_enabled) {
            throw errors_1.errors.forbidden('live_mode_not_enabled', 'Live mode is not available yet. PayLab is in simulation until CBN authorisation and a partner bank are in place.');
        }
    }
};
exports.DashboardController = DashboardController;
__decorate([
    (0, common_1.Get)('me'),
    __param(0, (0, context_1.Session)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], DashboardController.prototype, "me", null);
__decorate([
    (0, common_1.Post)('2fa/setup'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, context_1.Session)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], DashboardController.prototype, "twoFactorSetup", null);
__decorate([
    (0, common_1.Post)('2fa/enable'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, context_1.Session)()),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, auth_dto_1.TotpCodeDto, Object]),
    __metadata("design:returntype", void 0)
], DashboardController.prototype, "twoFactorEnable", null);
__decorate([
    (0, common_1.Get)('keys'),
    (0, guards_1.Roles)('owner', 'admin', 'developer'),
    __param(0, (0, context_1.Session)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], DashboardController.prototype, "listKeys", null);
__decorate([
    (0, common_1.Post)('keys/:mode/roll'),
    (0, common_1.HttpCode)(200),
    (0, guards_1.Roles)('owner', 'admin', 'developer'),
    __param(0, (0, context_1.Session)()),
    __param(1, (0, common_1.Param)('mode')),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", Promise)
], DashboardController.prototype, "rollKeys", null);
__decorate([
    (0, common_1.Put)('keys/:mode/ip-allowlist'),
    (0, guards_1.Roles)('owner', 'admin', 'developer'),
    __param(0, (0, context_1.Session)()),
    __param(1, (0, common_1.Param)('mode')),
    __param(2, (0, common_1.Body)()),
    __param(3, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, IpAllowlistDto, Object]),
    __metadata("design:returntype", Promise)
], DashboardController.prototype, "ipAllowlist", null);
__decorate([
    (0, common_1.Get)('balance/:mode'),
    __param(0, (0, context_1.Session)()),
    __param(1, (0, common_1.Param)('mode')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], DashboardController.prototype, "balance", null);
__decorate([
    (0, common_1.Get)('logs/:mode'),
    (0, guards_1.Roles)('owner', 'admin', 'developer'),
    __param(0, (0, context_1.Session)()),
    __param(1, (0, common_1.Param)('mode')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], DashboardController.prototype, "logs", null);
exports.DashboardController = DashboardController = __decorate([
    (0, common_1.Controller)('dashboard'),
    (0, common_1.UseGuards)(guards_1.SessionGuard),
    __metadata("design:paramtypes", [auth_service_1.AuthService,
        keys_service_1.KeysService,
        ledger_service_1.LedgerService,
        db_service_1.DbService,
        audit_service_1.AuditService])
], DashboardController);
//# sourceMappingURL=dashboard.controller.js.map