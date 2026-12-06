import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DbService } from '../db/db.service';
import { LedgerService } from '../ledger/ledger.service';
import { KeysService } from '../keys/keys.service';
import { AuditService } from '../common/audit.service';
import { newId } from '../common/ids';
import { errors } from '../common/errors';
import { decrypt, encrypt, hashPassword, newTotpSecret, verifyPassword, verifyTotp } from '../common/crypto';
import type { SessionClaims } from '../common/guards';
import type { LoginDto, SignupDto } from './auth.dto';

const LOCK_AFTER = 5; // failed logins
const LOCK_MINUTES = 15;

interface UserRow {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  password_hash: string;
  totp_secret_enc: string | null;
  totp_enabled: boolean;
  failed_logins: number;
  locked_until: string | null;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly db: DbService,
    private readonly jwt: JwtService,
    private readonly ledger: LedgerService,
    private readonly keys: KeysService,
    private readonly audit: AuditService,
  ) {}

  private session(userId: string, businessId: string) {
    const claims: SessionClaims = { sub: userId, bid: businessId, purpose: 'session' };
    return this.jwt.signAsync(claims, { expiresIn: '12h' });
  }

  async signup(dto: SignupDto, ip: string) {
    const email = dto.email.trim().toLowerCase();
    const passwordHash = await hashPassword(dto.password);
    return this.db.tx(async (c) => {
      const taken = await this.db.one('SELECT 1 FROM users WHERE lower(email) = $1', [email], c);
      if (taken) throw errors.conflict('email_taken', 'An account with this email already exists. Sign in instead.');
      const userId = newId('usr');
      const businessId = newId('biz');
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

  async login(dto: LoginDto, ip: string) {
    const user = await this.db.one<UserRow>('SELECT * FROM users WHERE lower(email) = $1', [dto.email.trim().toLowerCase()]);
    const bad = errors.auth('invalid_credentials', 'Email or password is incorrect.');
    if (!user) {
      await hashPassword(dto.password); // same timing as a real check
      throw bad;
    }
    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      throw errors.forbidden('account_locked', `Too many failed attempts. Try again after ${LOCK_MINUTES} minutes.`);
    }
    if (!(await verifyPassword(dto.password, user.password_hash))) {
      const failed = user.failed_logins + 1;
      await this.db.query(
        `UPDATE users SET failed_logins = $2, locked_until = CASE WHEN $2 >= ${LOCK_AFTER} THEN now() + interval '${LOCK_MINUTES} minutes' ELSE NULL END WHERE id = $1`,
        [user.id, failed],
      );
      await this.audit.record({ actorType: 'user', actorId: user.id, action: 'auth.login_failed', ip });
      throw bad;
    }
    await this.db.query('UPDATE users SET failed_logins = 0, locked_until = NULL WHERE id = $1', [user.id]);
    const m = await this.db.one<{ business_id: string }>('SELECT business_id FROM memberships WHERE user_id = $1 ORDER BY created_at LIMIT 1', [user.id]);
    if (!m) throw errors.forbidden('no_business', 'Your account is not linked to a business.');

    if (user.totp_enabled) {
      const claims: SessionClaims = { sub: user.id, bid: m.business_id, purpose: '2fa' };
      return { two_factor_required: true, challenge_token: await this.jwt.signAsync(claims, { expiresIn: '5m' }) };
    }
    await this.audit.record({ actorType: 'user', actorId: user.id, businessId: m.business_id, action: 'auth.login', ip });
    return { two_factor_required: false, token: await this.session(user.id, m.business_id) };
  }

  async loginTwoFactor(challengeToken: string, code: string, ip: string) {
    let claims: SessionClaims;
    try {
      claims = await this.jwt.verifyAsync<SessionClaims>(challengeToken);
    } catch {
      throw errors.auth('challenge_expired', 'Sign-in took too long. Start again.');
    }
    if (claims.purpose !== '2fa') throw errors.auth('invalid_challenge', 'Invalid sign-in challenge.');
    const user = await this.db.one<UserRow>('SELECT * FROM users WHERE id = $1', [claims.sub]);
    if (!user?.totp_enabled || !user.totp_secret_enc || !verifyTotp(decrypt(user.totp_secret_enc), code)) {
      throw errors.auth('invalid_code', 'That code is not correct. Check your authenticator app.');
    }
    await this.audit.record({ actorType: 'user', actorId: user.id, businessId: claims.bid, action: 'auth.login', ip, details: { two_factor: true } });
    return { token: await this.session(user.id, claims.bid) };
  }

  async startTwoFactorSetup(userId: string) {
    const user = await this.db.one<UserRow>('SELECT * FROM users WHERE id = $1', [userId]);
    if (!user) throw errors.notFound('user_not_found', 'User not found.');
    if (user.totp_enabled) throw errors.conflict('two_factor_already_enabled', 'Two-factor sign-in is already on.');
    const secret = newTotpSecret();
    await this.db.query('UPDATE users SET totp_secret_enc = $2 WHERE id = $1', [userId, encrypt(secret)]);
    return {
      secret,
      otpauth_url: `otpauth://totp/PayLab:${encodeURIComponent(user.email)}?secret=${secret}&issuer=PayLab&digits=6&period=30`,
    };
  }

  async enableTwoFactor(userId: string, businessId: string, code: string, ip: string) {
    const user = await this.db.one<UserRow>('SELECT * FROM users WHERE id = $1', [userId]);
    if (!user?.totp_secret_enc) throw errors.invalid('two_factor_not_started', 'Start two-factor setup first.');
    if (!verifyTotp(decrypt(user.totp_secret_enc), code)) throw errors.invalid('invalid_code', 'That code is not correct.', 'code');
    await this.db.query('UPDATE users SET totp_enabled = TRUE WHERE id = $1', [userId]);
    await this.audit.record({ actorType: 'user', actorId: userId, businessId, action: 'auth.two_factor_enabled', ip });
    return { two_factor_enabled: true };
  }

  async me(userId: string, businessId: string) {
    const row = await this.db.one(
      `SELECT u.id, u.email, u.first_name, u.last_name, u.totp_enabled AS two_factor_enabled, m.role,
              b.id AS business_id, b.name AS business_name, b.industry, b.status, b.kyc_tier, b.live_enabled
         FROM users u JOIN memberships m ON m.user_id = u.id JOIN businesses b ON b.id = m.business_id
        WHERE u.id = $1 AND b.id = $2`,
      [userId, businessId],
    );
    if (!row) throw errors.notFound('user_not_found', 'User not found.');
    return {
      user: { id: row.id, email: row.email, first_name: row.first_name, last_name: row.last_name, role: row.role, two_factor_enabled: row.two_factor_enabled },
      business: { id: row.business_id, name: row.business_name, industry: row.industry, status: row.status, kyc_tier: row.kyc_tier, live_enabled: row.live_enabled },
    };
  }
}
