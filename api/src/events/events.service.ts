import { Injectable, Logger } from '@nestjs/common';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { DbService, type Queryable } from '../db/db.service';
import { newId } from '../common/ids';
import { decrypt, encrypt, randomHex, sign } from '../common/crypto';
import { errors } from '../common/errors';
import type { Mode } from '../common/context';
import { EmailService } from '../email/email.service';
import type { ReceiptInput } from '../email/templates';

export const EVENT_TYPES = [
  'payment.succeeded',
  'payment.failed',
  'payment.requires_review',
  'virtual_account.credited',
  'payout.succeeded',
  'payout.failed',
  'payout.reversed',
  'refund.processed',
  'refund.failed',
  'settlement.paid',
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

/** Retry schedule after a failed delivery, in minutes. Gives up after ~3 days. */
const BACKOFF_MIN = [1, 5, 30, 120, 360, 720, 720, 720, 720, 720];

/** Hosts webhooks may never reach: loopback, private, link-local and cloud metadata ranges. */
function privateAddress(ip: string) {
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase();
    return v === '::1' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80') || v.startsWith('::ffff:127.') || v === '::';
  }
  const [a, b] = ip.split('.').map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
}

@Injectable()
export class EventsService {
  private readonly log = new Logger('Webhooks');

  constructor(
    private readonly db: DbService,
    private readonly email: EmailService,
  ) {}

  /** Record an event and queue a delivery for every subscribed endpoint. Call inside the money transaction. */
  async emit(businessId: string, mode: Mode, type: EventType, data: Record<string, unknown>, client?: Queryable) {
    const id = newId('evt');
    await this.db.query('INSERT INTO events (id, business_id, mode, type, data) VALUES ($1,$2,$3,$4,$5)', [id, businessId, mode, type, JSON.stringify(data)], client);
    const endpoints = await this.db.query<{ id: string }>(
      `SELECT id FROM webhook_endpoints WHERE business_id = $1 AND mode = $2 AND active AND (cardinality(events) = 0 OR $3 = ANY(events))`,
      [businessId, mode, type],
      client,
    );
    for (const e of endpoints) {
      await this.db.query(`INSERT INTO webhook_deliveries (id, event_id, endpoint_id, status) VALUES ($1,$2,$3,'pending')`, [newId('whd'), id, e.id], client);
    }
    // Receipts go out for every successful payment, whether or not the merchant uses webhooks.
    if (type === 'payment.succeeded') await this.email.queuePaymentEmails(businessId, mode, data as unknown as ReceiptInput['payment'], client);
    return id;
  }

  static async assertSafeUrl(raw: string, mode: Mode) {
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      throw errors.invalid('invalid_url', 'Webhook URL is not a valid URL.', 'url');
    }
    if (url.protocol !== 'https:' && !(mode === 'test' && url.protocol === 'http:')) {
      throw errors.invalid('https_required', 'Live webhook URLs must use https.', 'url');
    }
    if (process.env.ALLOW_PRIVATE_WEBHOOKS === 'true') return url;
    const host = url.hostname.replace(/^\[|\]$/g, '');
    const addrs = isIP(host) ? [host] : (await lookup(host, { all: true }).catch(() => [])).map((a) => a.address);
    if (!addrs.length) throw errors.invalid('unresolvable_host', `Could not resolve ${host}.`, 'url');
    if (addrs.some(privateAddress)) throw errors.invalid('private_address', 'Webhook URLs cannot point to private or internal addresses.', 'url');
    return url;
  }

  async addEndpoint(businessId: string, mode: Mode, url: string, events: string[]) {
    await EventsService.assertSafeUrl(url, mode);
    const bad = events.find((e) => !(EVENT_TYPES as readonly string[]).includes(e));
    if (bad) throw errors.invalid('unknown_event', `Unknown event type ${bad}.`, 'events');
    const secret = `whsec_${randomHex(24)}`;
    const id = newId('we');
    await this.db.query('INSERT INTO webhook_endpoints (id, business_id, mode, url, secret_enc, events) VALUES ($1,$2,$3,$4,$5,$6)', [id, businessId, mode, url, encrypt(secret), events]);
    return { id, url, events, mode, secret };
  }

  async listEndpoints(businessId: string) {
    return this.db.query('SELECT id, mode, url, events, active, created_at FROM webhook_endpoints WHERE business_id = $1 ORDER BY created_at', [businessId]);
  }

  async removeEndpoint(businessId: string, id: string) {
    const rows = await this.db.query('UPDATE webhook_endpoints SET active = FALSE WHERE id = $1 AND business_id = $2 RETURNING id', [id, businessId]);
    if (!rows.length) throw errors.notFound('endpoint_not_found', 'Webhook endpoint not found.');
    return { id, active: false };
  }

  async recentDeliveries(businessId: string, mode: Mode) {
    return this.db.query(
      `SELECT d.id, e.type AS event, e.id AS event_id, d.status, d.http_status, d.attempts, d.last_error, d.created_at, d.delivered_at
         FROM webhook_deliveries d JOIN events e ON e.id = d.event_id
        WHERE e.business_id = $1 AND e.mode = $2 ORDER BY d.created_at DESC LIMIT 50`,
      [businessId, mode],
    );
  }

  /** Send every due delivery once. Called by the worker every few seconds. */
  async dispatchDue(limit = 50): Promise<number> {
    const due = await this.db.tx(async (c) => {
      const rows = await c.query<{ id: string; attempts: number; url: string; secret_enc: string; mode: Mode; event: { id: string; type: string; data: unknown; created_at: string; mode: Mode } }>(
        `SELECT d.id, d.attempts, w.url, w.secret_enc, w.mode,
                json_build_object('id', e.id, 'type', e.type, 'data', e.data, 'created_at', e.created_at, 'mode', e.mode) AS event
           FROM webhook_deliveries d
           JOIN webhook_endpoints w ON w.id = d.endpoint_id
           JOIN events e ON e.id = d.event_id
          WHERE d.status = 'pending' AND d.next_attempt_at <= now()
          ORDER BY d.next_attempt_at LIMIT $1 FOR UPDATE OF d SKIP LOCKED`,
        [limit],
      );
      // Claim them for 2 minutes so another worker doesn't send them too.
      if (rows.rows.length) await c.query(`UPDATE webhook_deliveries SET next_attempt_at = now() + interval '2 minutes' WHERE id = ANY($1)`, [rows.rows.map((r) => r.id)]);
      return rows.rows;
    });

    await Promise.all(due.map((d) => this.deliver(d)));
    return due.length;
  }

  private async deliver(d: { id: string; attempts: number; url: string; secret_enc: string; mode: Mode; event: unknown }) {
    const body = JSON.stringify(d.event);
    const ts = String(Math.floor(Date.now() / 1000));
    let status: number | null = null;
    let error: string | null = null;
    try {
      await EventsService.assertSafeUrl(d.url, d.mode); // re-check: DNS can change after the endpoint was saved
      const res = await fetch(d.url, {
        method: 'POST',
        redirect: 'manual',
        signal: AbortSignal.timeout(10_000),
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'PayLab-Webhooks/1.0',
          'X-PayLab-Timestamp': ts,
          'X-PayLab-Signature': sign(decrypt(d.secret_enc), `${ts}.${body}`),
        },
        body,
      });
      status = res.status;
      if (status < 200 || status >= 300) error = `HTTP ${status}`;
    } catch (err) {
      error = err instanceof Error ? err.message : String(err);
    }

    const attempts = d.attempts + 1;
    if (!error) {
      await this.db.query(`UPDATE webhook_deliveries SET status = 'delivered', attempts = $2, http_status = $3, last_error = NULL, delivered_at = now() WHERE id = $1`, [d.id, attempts, status]);
      return;
    }
    const wait = BACKOFF_MIN[attempts - 1];
    if (wait === undefined) {
      await this.db.query(`UPDATE webhook_deliveries SET status = 'failed', attempts = $2, http_status = $3, last_error = $4 WHERE id = $1`, [d.id, attempts, status, error.slice(0, 300)]);
      this.log.warn(`delivery ${d.id} failed permanently: ${error}`);
    } else {
      await this.db.query(
        `UPDATE webhook_deliveries SET attempts = $2, http_status = $3, last_error = $4, next_attempt_at = now() + ($5 || ' minutes')::interval WHERE id = $1`,
        [d.id, attempts, status, error.slice(0, 300), String(wait)],
      );
    }
  }
}
