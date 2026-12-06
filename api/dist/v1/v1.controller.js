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
exports.V1Controller = void 0;
const common_1 = require("@nestjs/common");
const guards_1 = require("../common/guards");
const interceptors_1 = require("../common/interceptors");
const context_1 = require("../common/context");
const ledger_service_1 = require("../ledger/ledger.service");
const banks_1 = require("./banks");
/** Public API, authenticated with a secret key. Payments, payouts and accounts arrive in Phases 5 and 6. */
let V1Controller = class V1Controller {
    ledger;
    constructor(ledger) {
        this.ledger = ledger;
    }
    async balance(api) {
        return { ...(await this.ledger.balances(api.businessId, api.mode)), mode: api.mode };
    }
    banks() {
        return { data: banks_1.BANKS };
    }
};
exports.V1Controller = V1Controller;
__decorate([
    (0, common_1.Get)('balance'),
    __param(0, (0, context_1.Api)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], V1Controller.prototype, "balance", null);
__decorate([
    (0, common_1.Get)('banks'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], V1Controller.prototype, "banks", null);
exports.V1Controller = V1Controller = __decorate([
    (0, common_1.Controller)('v1'),
    (0, common_1.UseGuards)(guards_1.ApiKeyGuard),
    (0, common_1.UseInterceptors)(interceptors_1.RequestLogInterceptor, interceptors_1.IdempotencyInterceptor),
    __metadata("design:paramtypes", [ledger_service_1.LedgerService])
], V1Controller);
//# sourceMappingURL=v1.controller.js.map