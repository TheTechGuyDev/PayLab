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
exports.AuditService = void 0;
const common_1 = require("@nestjs/common");
const db_service_1 = require("../db/db.service");
const crypto_1 = require("./crypto");
/** Append-only, hash-chained audit log: each row's hash covers the previous row's hash. */
let AuditService = class AuditService {
    db;
    constructor(db) {
        this.db = db;
    }
    async record(input, client) {
        const run = async (c) => {
            await c.query('SELECT pg_advisory_xact_lock(424242)'); // serialise the chain
            const prev = await c.query('SELECT hash FROM audit_logs ORDER BY id DESC LIMIT 1');
            const prevHash = prev.rows[0]?.hash ?? 'genesis';
            const createdAt = new Date().toISOString();
            const hash = (0, crypto_1.sha256)(JSON.stringify([prevHash, input.actorType, input.actorId, input.businessId, input.action, input.target, input.details ?? {}, createdAt]));
            await c.query(`INSERT INTO audit_logs (actor_type, actor_id, business_id, action, target, ip, details, prev_hash, hash, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`, [input.actorType, input.actorId ?? null, input.businessId ?? null, input.action, input.target ?? null, input.ip ?? null, input.details ?? {}, prevHash, hash, createdAt]);
        };
        if (client)
            return run(client);
        return this.db.tx(run);
    }
};
exports.AuditService = AuditService;
exports.AuditService = AuditService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [db_service_1.DbService])
], AuditService);
//# sourceMappingURL=audit.service.js.map