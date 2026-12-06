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
exports.AppModule = void 0;
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const jwt_1 = require("@nestjs/jwt");
const throttler_1 = require("@nestjs/throttler");
const db_service_1 = require("./db/db.service");
const ledger_service_1 = require("./ledger/ledger.service");
const keys_service_1 = require("./keys/keys.service");
const audit_service_1 = require("./common/audit.service");
const auth_service_1 = require("./auth/auth.service");
const auth_controller_1 = require("./auth/auth.controller");
const dashboard_controller_1 = require("./dashboard/dashboard.controller");
const v1_controller_1 = require("./v1/v1.controller");
const guards_1 = require("./common/guards");
const interceptors_1 = require("./common/interceptors");
const config_1 = require("./config");
let HealthController = class HealthController {
    db;
    constructor(db) {
        this.db = db;
    }
    async health() {
        await this.db.query('SELECT 1');
        return { status: 'ok', mode: 'simulation' };
    }
};
__decorate([
    (0, common_1.Get)('health'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], HealthController.prototype, "health", null);
HealthController = __decorate([
    (0, common_1.Controller)(),
    __metadata("design:paramtypes", [db_service_1.DbService])
], HealthController);
let AppModule = class AppModule {
};
exports.AppModule = AppModule;
exports.AppModule = AppModule = __decorate([
    (0, common_1.Global)(),
    (0, common_1.Module)({
        imports: [
            jwt_1.JwtModule.registerAsync({ useFactory: () => ({ secret: config_1.config.jwtSecret, signOptions: { algorithm: 'HS256', issuer: 'paylab' }, verifyOptions: { algorithms: ['HS256'], issuer: 'paylab' } }) }),
            throttler_1.ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 300 }]),
        ],
        controllers: [HealthController, auth_controller_1.AuthController, dashboard_controller_1.DashboardController, v1_controller_1.V1Controller],
        providers: [
            db_service_1.DbService,
            ledger_service_1.LedgerService,
            keys_service_1.KeysService,
            audit_service_1.AuditService,
            auth_service_1.AuthService,
            guards_1.ApiKeyGuard,
            guards_1.SessionGuard,
            interceptors_1.IdempotencyInterceptor,
            interceptors_1.RequestLogInterceptor,
            { provide: core_1.APP_GUARD, useClass: throttler_1.ThrottlerGuard },
        ],
        exports: [db_service_1.DbService, ledger_service_1.LedgerService, keys_service_1.KeysService, audit_service_1.AuditService],
    })
], AppModule);
//# sourceMappingURL=app.module.js.map