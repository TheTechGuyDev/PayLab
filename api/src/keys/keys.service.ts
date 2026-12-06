import { Injectable } from '@nestjs/common';
import { DbService, type Queryable } from '../db/db.service';
import { newId } from '../common/ids';
import { randomHex, sha256 } from '../common/crypto';
import { errors } from '../common/errors';
import type { Mode } from '../common/context';

export interface IssuedKeys {
  mode: Mode;
  public_key: string;
  secret_key: string; // shown once, never stored
}

export interface KeyInfo {
  id: string;
  mode: Mode;
  kind: 'public' | 'secret';
  display: string;
  ip_allowlist: string[];
  last_used_at: string | null;
  created_at: string;
}

const display = (key: string) => `${key.slice(0, 12)}...${key.slice(-4)}`;

@Injectable()
export class KeysService {
  constructor(private readonly db: DbService) {}

  /** Issue a fresh public/secret pair for a mode, revoking any active pair. */
  async issue(businessId: string, mode: Mode, client?: Queryable): Promise<IssuedKeys> {
    const publicKey = `pk_${mode}_${randomHex(16)}`;
    const secretKey = `sk_${mode}_${randomHex(24)}`;
    await this.db.query(`UPDATE api_keys SET revoked_at = now() WHERE business_id = $1 AND mode = $2 AND revoked_at IS NULL`, [businessId, mode], client);
    for (const [kind, key] of [['public', publicKey], ['secret', secretKey]] as const) {
      await this.db.query(
        `INSERT INTO api_keys (id, business_id, mode, kind, key_hash, display) VALUES ($1,$2,$3,$4,$5,$6)`,
        [newId('key'), businessId, mode, kind, sha256(key), display(key)],
        client,
      );
    }
    return { mode, public_key: publicKey, secret_key: secretKey };
  }

  async list(businessId: string): Promise<KeyInfo[]> {
    return this.db.query<KeyInfo>(
      `SELECT id, mode, kind, display, ip_allowlist, last_used_at, created_at FROM api_keys
        WHERE business_id = $1 AND revoked_at IS NULL ORDER BY mode, kind`,
      [businessId],
    );
  }

  async setIpAllowlist(businessId: string, mode: Mode, ips: string[]) {
    await this.db.query(
      `UPDATE api_keys SET ip_allowlist = $3 WHERE business_id = $1 AND mode = $2 AND kind = 'secret' AND revoked_at IS NULL`,
      [businessId, mode, ips],
    );
  }

  /** Look up a key presented in an Authorization header. */
  async authenticate(rawKey: string, ip: string) {
    const m = rawKey.match(/^(sk|pk)_(test|live)_[0-9a-f]{32,48}$/);
    if (!m) throw errors.auth('invalid_api_key', 'Invalid API key. Use your secret key: Authorization: Bearer sk_test_...');
    const row = await this.db.one<{ id: string; business_id: string; mode: Mode; kind: string; ip_allowlist: string[]; revoked_at: string | null; status: string }>(
      `SELECT k.id, k.business_id, k.mode, k.kind, k.ip_allowlist, k.revoked_at, b.status
         FROM api_keys k JOIN businesses b ON b.id = k.business_id WHERE k.key_hash = $1`,
      [sha256(rawKey)],
    );
    if (!row) throw errors.auth('invalid_api_key', 'Invalid API key.');
    if (row.revoked_at) throw errors.auth('key_revoked', 'This API key was rolled or revoked. Get the current key from your dashboard.');
    if (row.status === 'suspended') throw errors.forbidden('business_suspended', 'This business is suspended. Contact PayLab support.');
    if (row.ip_allowlist.length && !row.ip_allowlist.includes(ip)) throw errors.forbidden('ip_not_allowed', `Requests from ${ip} are not allowed for this key.`);
    // Fire and forget: last-used timestamp is informational.
    this.db.query('UPDATE api_keys SET last_used_at = now() WHERE id = $1', [row.id]).catch(() => undefined);
    return { keyId: row.id, businessId: row.business_id, mode: row.mode, kind: row.kind as 'public' | 'secret' };
  }
}
