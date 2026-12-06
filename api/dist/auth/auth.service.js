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
exports.AuthService = void 0;
const common_1 = require("@nestjs/common");
const jwt_1 = require("@nestjs/jwt");
const db_service_1 = require("../db/db.service");
const ledger_service_1 = require("../ledger/ledger.service");
const keys_service_1 = require("../keys/keys.service");
const audit_service_1 = require("../common/audit.service");
const ids_1 = require("../common/ids");
const errors_1 = require("../common/errors");
const crypto_1 = require("../common/crypto");
const LOCK_AFTER = 5; // failed logins
const LOCK_MINUTES = 15;
let AuthService = class AuthService {
    db;
    jwt;
    ledger;
    keys;
    audit;
    constructor(db, jwt, ledger, keys, audit) {
        this.db = db;
        this.jwt = jwt;
        this.ledger = ledger;
        this.keys = keys;
        this.audit = audit;
    }
    session(userId, businessId) {
        const claims = { sub: userId, bid: businessId, purpose: 'session' };
        return this.jwt.signAsync(claims, { expiresIn: '12h' });
    }
    async signup(dto, ip) {
        const email = dto.email.trim().toLowerCase();
        const passwordHash = await (0, crypto_1.hashPassword)(dto.password);
        return this.db.tx(async (c) => {
            const taken = await this.db.one('SELECT 1 FROM users WHERE lower(email) = $1', [email], c);
            if (taken)
                throw errors_1.errors.conflict('email_taken', 'An account with this email already exists. Sign in instead.');
            const userId = (0, ids_1.newId)('usr');
            const businessId = (0, ids_1.newId)('biz');
            await c.query('INSERT INTO businesses (id, name, industry) VALUES ($1,$2,$3)', [businessId, dto.business_name.trim(), dto.industry]);
            await c.query('INSERT INTO users (id, email, first_name, last_name, password_hash) VALUES ($1,$2,$3,$4,$5)', [
                userId, email, dto.first_name.trim(), dto.last_name.trim(), passwordHash,
            ]);
            await c.query(`INSERT INTO memberships (user_id, business_id, role) VALUES ($1,$2,'owner')`, [userId, businessId]);
            await this.ledger.openMerchantAccounts(businessId, 'test', c);
            const testKeys = await this.keys.issue(businessId, 'test', c);
            await this.audit.record({ actorType: 'user', actorId: userId, businessId, action: 'business.created', target: businessId, ip }, c);
            return {
                token: await this.session(userId, businessId),
                user: { id: userId, email, first_name: dto.first_name.trim(), last_name: dto.last_name.trim(), two_factor_enabled: false },
                business: { id: businessId, name: dto.business_name.trim(), industry: dto.industry, status: 'pending_kyc', live_enabled: false },
                keys: testKeys,
            };
        });
    }
    async login(dto, ip) {
        const user = await this.db.one('SELECT * FROM users WHERE lower(email) = $1', [dto.email.trim().toLowerCase()]);
        const bad = errors_1.errors.auth('invalid_credentials', 'Email or password is incorrect.');
        if (!user) {
            await (0, crypto_1.hashPassword)(dto.password); // same timing as a real check
            throw bad;
        }
        if (user.locked_until && new Date(user.locked_until) > new Date()) {
            throw errors_1.errors.forbidden('account_locked', `Too many failed attempts. Try again after ${LOCK_MINUTES} minutes.`);
        }
        if (!(await (0, crypto_1.verifyPassword)(dto.password, user.password_hash))) {
            const failed = user.failed_logins + 1;
            await this.db.query(`UPDATE users SET failed_logins = $2, locked_until = CASE WHEN $2 >= ${LOCK_AFTER} THEN now() + interval '${LOCK_MINUTES} minutes' ELSE NULL END WHERE id = $1`, [user.id, failed]);
            await this.audit.record({ actorType: 'user', actorId: user.id, action: 'auth.login_failed', ip });
            throw bad;
        }
        await this.db.query('UPDATE users SET failed_logins = 0, locked_until = NULL WHERE id = $1', [user.id]);
        const m = await this.db.one('SELECT business_id FROM memberships WHERE user_id = $1 ORDER BY created_at LIMIT 1', [user.id]);
        if (!m)
            throw errors_1.errors.forbidden('no_business', 'Your account is not linked to a business.');
        if (user.totp_enabled) {
            const claims = { sub: user.id, bid: m.business_id, purpose: '2fa' };
            return { two_factor_required: true, challenge_token: await this.jwt.signAsync(claims, { expiresIn: '5m' }) };
        }
        await this.audit.record({ actorType: 'user', actorId: user.id, businessId: m.business_id, action: 'auth.login', ip });
        return { two_factor_required: false, token: await this.session(user.id, m.business_id) };
    }
    async loginTwoFactor(challengeToken, code, ip) {
        let claims;
        try {
            claims = await this.jwt.verifyAsync(challengeToken);
        }
        catch {
            throw errors_1.errors.auth('challenge_expired', 'Sign-in took too long. Start again.');
        }
        if (claims.purpose !== '2fa')
            throw errors_1.errors.auth('invalid_challenge', 'Invalid sign-in challenge.');
        const user = await this.db.one('SELECT * FROM users WHERE id = $1', [claims.sub]);
        if (!user?.totp_enabled || !user.totp_secret_enc || !(0, crypto_1.verifyTotp)((0, crypto_1.decrypt)(user.totp_secret_enc), code)) {
            throw errors_1.errors.auth('invalid_code', 'That code is not correct. Check your authenticator app.');
        }
        await this.audit.record({ actorType: 'user', actorId: user.id, businessId: claims.bid, action: 'auth.login', ip, details: { two_factor: true } });
        return { token: await this.session(user.id, claims.bid) };
    }
    async startTwoFactorSetup(userId) {
        const user = await this.db.one('SELECT * FROM users WHERE id = $1', [userId]);
        if (!user)
            throw errors_1.errors.notFound('user_not_found', 'User not found.');
        if (user.totp_enabled)
            throw errors_1.errors.conflict('two_factor_already_enabled', 'Two-factor sign-in is already on.');
        const secret = (0, crypto_1.newTotpSecret)();
        await this.db.query('UPDATE users SET totp_secret_enc = $2 WHERE id = $1', [userId, (0, crypto_1.encrypt)(secret)]);
        return {
            secret,
            otpauth_url: `otpauth://totp/PayLab:${encodeURIComponent(user.email)}?secret=${secret}&issuer=PayLab&digits=6&period=30`,
        };
    }
    async enableTwoFactor(userId, businessId, code, ip) {
        const user = await this.db.one('SELECT * FROM users WHERE id = $1', [userId]);
        if (!user?.totp_secret_enc)
            throw errors_1.errors.invalid('two_factor_not_started', 'Start two-factor setup first.');
        if (!(0, crypto_1.verifyTotp)((0, crypto_1.decrypt)(user.totp_secret_enc), code))
            throw errors_1.errors.invalid('invalid_code', 'That code is not correct.', 'code');
        await this.db.query('UPDATE users SET totp_enabled = TRUE WHERE id = $1', [userId]);
        await this.audit.record({ actorType: 'user', actorId: userId, businessId, action: 'auth.two_factor_enabled', ip });
        return { two_factor_enabled: true };
    }
    async me(userId, businessId) {
        const row = await this.db.one(`SELECT u.id, u.email, u.first_name, u.last_name, u.totp_enabled AS two_factor_enabled, m.role,
              b.id AS business_id, b.name AS business_name, b.industry, b.status, b.kyc_tier, b.live_enabled
         FROM users u JOIN memberships m ON m.user_id = u.id JOIN businesses b ON b.id = m.business_id
        WHERE u.id = $1 AND b.id = $2`, [userId, businessId]);
        if (!row)
            throw errors_1.errors.notFound('user_not_found', 'User not found.');
        return {
            user: { id: row.id, email: row.email, first_name: row.first_name, last_name: row.last_name, role: row.role, two_factor_enabled: row.two_factor_enabled },
            business: { id: row.business_id, name: row.business_name, industry: row.industry, status: row.status, kyc_tier: row.kyc_tier, live_enabled: row.live_enabled },
        };
    }
};
exports.AuthService = AuthService;
exports.AuthService = AuthService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [db_service_1.DbService,
        jwt_1.JwtService,
        ledger_service_1.LedgerService,
        keys_service_1.KeysService,
        audit_service_1.AuditService])
], AuthService);
//# sourceMappingURL=auth.service.js.map