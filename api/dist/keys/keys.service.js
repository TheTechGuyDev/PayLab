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
exports.KeysService = void 0;
const common_1 = require("@nestjs/common");
const db_service_1 = require("../db/db.service");
const ids_1 = require("../common/ids");
const crypto_1 = require("../common/crypto");
const errors_1 = require("../common/errors");
const display = (key) => `${key.slice(0, 12)}...${key.slice(-4)}`;
let KeysService = class KeysService {
    db;
    constructor(db) {
        this.db = db;
    }
    /** Issue a fresh public/secret pair for a mode, revoking any active pair. */
    async issue(businessId, mode, client) {
        const publicKey = `pk_${mode}_${(0, crypto_1.randomHex)(16)}`;
        const secretKey = `sk_${mode}_${(0, crypto_1.randomHex)(24)}`;
        await this.db.query(`UPDATE api_keys SET revoked_at = now() WHERE business_id = $1 AND mode = $2 AND revoked_at IS NULL`, [businessId, mode], client);
        for (const [kind, key] of [['public', publicKey], ['secret', secretKey]]) {
            await this.db.query(`INSERT INTO api_keys (id, business_id, mode, kind, key_hash, display) VALUES ($1,$2,$3,$4,$5,$6)`, [(0, ids_1.newId)('key'), businessId, mode, kind, (0, crypto_1.sha256)(key), display(key)], client);
        }
        return { mode, public_key: publicKey, secret_key: secretKey };
    }
    async list(businessId) {
        return this.db.query(`SELECT id, mode, kind, display, ip_allowlist, last_used_at, created_at FROM api_keys
        WHERE business_id = $1 AND revoked_at IS NULL ORDER BY mode, kind`, [businessId]);
    }
    async setIpAllowlist(businessId, mode, ips) {
        await this.db.query(`UPDATE api_keys SET ip_allowlist = $3 WHERE business_id = $1 AND mode = $2 AND kind = 'secret' AND revoked_at IS NULL`, [businessId, mode, ips]);
    }
    /** Look up a key presented in an Authorization header. */
    async authenticate(rawKey, ip) {
        const m = rawKey.match(/^(sk|pk)_(test|live)_[0-9a-f]{32,48}$/);
        if (!m)
            throw errors_1.errors.auth('invalid_api_key', 'Invalid API key. Use your secret key: Authorization: Bearer sk_test_...');
        const row = await this.db.one(`SELECT k.id, k.business_id, k.mode, k.kind, k.ip_allowlist, k.revoked_at, b.status
         FROM api_keys k JOIN businesses b ON b.id = k.business_id WHERE k.key_hash = $1`, [(0, crypto_1.sha256)(rawKey)]);
        if (!row)
            throw errors_1.errors.auth('invalid_api_key', 'Invalid API key.');
        if (row.revoked_at)
            throw errors_1.errors.auth('key_revoked', 'This API key was rolled or revoked. Get the current key from your dashboard.');
        if (row.status === 'suspended')
            throw errors_1.errors.forbidden('business_suspended', 'This business is suspended. Contact PayLab support.');
        if (row.ip_allowlist.length && !row.ip_allowlist.includes(ip))
            throw errors_1.errors.forbidden('ip_not_allowed', `Requests from ${ip} are not allowed for this key.`);
        // Fire and forget: last-used timestamp is informational.
        this.db.query('UPDATE api_keys SET last_used_at = now() WHERE id = $1', [row.id]).catch(() => undefined);
        return { keyId: row.id, businessId: row.business_id, mode: row.mode, kind: row.kind };
    }
};
exports.KeysService = KeysService;
exports.KeysService = KeysService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [db_service_1.DbService])
], KeysService);
//# sourceMappingURL=keys.service.js.map