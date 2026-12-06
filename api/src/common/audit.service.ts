import { Injectable } from '@nestjs/common';
import { DbService, type Queryable } from '../db/db.service';
import { sha256 } from './crypto';

export interface AuditInput {
  actorType: 'user' | 'api_key' | 'system' | 'staff';
  actorId?: string;
  businessId?: string;
  action: string;
  target?: string;
  ip?: string;
  details?: Record<string, unknown>;
}

/** Append-only, hash-chained audit log: each row's hash covers the previous row's hash. */
@Injectable()
export class AuditService {
  constructor(private readonly db: DbService) {}

  async record(input: AuditInput, client?: Queryable) {
    const run = async (c: Queryable) => {
      await c.query('SELECT pg_advisory_xact_lock(424242)'); // serialise the chain
      const prev = await c.query<{ hash: string }>('SELECT hash FROM audit_logs ORDER BY id DESC LIMIT 1');
      const prevHash = prev.rows[0]?.hash ?? 'genesis';
      const createdAt = new Date().toISOString();
      const hash = sha256(JSON.stringify([prevHash, input.actorType, input.actorId, input.businessId, input.action, input.target, input.details ?? {}, createdAt]));
      await c.query(
        `INSERT INTO audit_logs (actor_type, actor_id, business_id, action, target, ip, details, prev_hash, hash, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [input.actorType, input.actorId ?? null, input.businessId ?? null, input.action, input.target ?? null, input.ip ?? null, input.details ?? {}, prevHash, hash, createdAt],
      );
    };
    if (client) return run(client);
    return this.db.tx(run);
  }
}
