import { Injectable, Logger } from '@nestjs/common';
import { DbService, type Queryable } from '../db/db.service';
import { newId } from '../common/ids';
import type { Mode } from '../common/context';
import { merchantAlert, payerReceipt, type ReceiptInput } from './templates';

/** Retry schedule after a failed send, in minutes. */
const BACKOFF_MIN = [1, 5, 30, 120, 360];

export interface Mailer {
  send(msg: { to: string; subject: string; html: string; text: string }): Promise<{ id: string | null }>;
}

/** Brevo (free: 300 emails a day). Needs BREVO_API_KEY and a verified EMAIL_FROM sender. */
export class BrevoMailer implements Mailer {
  constructor(private readonly apiKey: string, private readonly from: string, private readonly fromName: string) {}

  async send(msg: { to: string; subject: string; html: string; text: string }) {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': this.apiKey, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        sender: { email: this.from, name: this.fromName },
        to: [{ email: msg.to }],
        subject: msg.subject,
        htmlContent: msg.html,
        textContent: msg.text,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const body = (await res.json().catch(() => ({}))) as { messageId?: string; message?: string };
    if (!res.ok) throw new Error(`Brevo ${res.status}: ${body.message ?? 'send failed'}`);
    return { id: body.messageId ?? null };
  }
}

@Injectable()
export class EmailService {
  private readonly log = new Logger('Email');
  /** Swappable for tests. Null when no provider is configured: emails are marked skipped. */
  mailer: Mailer | null =
    process.env.BREVO_API_KEY && process.env.EMAIL_FROM
      ? new BrevoMailer(process.env.BREVO_API_KEY, process.env.EMAIL_FROM, process.env.EMAIL_FROM_NAME ?? 'PayLab')
      : null;

  constructor(private readonly db: DbService) {}

  /** Queue the payer receipt and the merchant alert for a successful payment. Safe to call twice. */
  async queuePaymentEmails(businessId: string, mode: Mode, payment: ReceiptInput['payment'], client?: Queryable) {
    const biz = await this.db.one<{ name: string; owner_email: string | null }>(
      `SELECT b.name,
              (SELECT u.email FROM memberships m JOIN users u ON u.id = m.user_id WHERE m.business_id = b.id AND m.role = 'owner' LIMIT 1) AS owner_email
         FROM businesses b WHERE b.id = $1`,
      [businessId],
      client,
    );
    if (!biz) return;
    const input: ReceiptInput = { merchant: biz.name, mode, payment };
    const queue = async (kind: string, to: string | null, msg: { subject: string; html: string; text: string }) => {
      if (!to) return;
      await this.db.query(
        `INSERT INTO email_outbox (id, business_id, mode, kind, dedupe_key, to_email, subject, html, text)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT (dedupe_key) DO NOTHING`,
        [newId('eml'), businessId, mode, kind, `${kind}:${payment.id}`, to, msg.subject, msg.html, msg.text],
        client,
      );
    };
    await queue('payment_receipt', payment.email, payerReceipt(input));
    await queue('payment_merchant_alert', biz.owner_email, merchantAlert(input));
  }

  /** Worker: send due emails. Returns how many were attempted. */
  async dispatchDue(limit = 20) {
    const due = await this.db.tx(async (c) => {
      const r = await c.query<{ id: string; to_email: string; subject: string; html: string; text: string; attempts: number }>(
        `SELECT id, to_email, subject, html, text, attempts FROM email_outbox
          WHERE status = 'pending' AND next_attempt_at <= now()
          ORDER BY next_attempt_at LIMIT $1 FOR UPDATE SKIP LOCKED`,
        [limit],
      );
      if (r.rows.length) await c.query(`UPDATE email_outbox SET next_attempt_at = now() + interval '2 minutes' WHERE id = ANY($1)`, [r.rows.map((x) => x.id)]);
      return r.rows;
    });

    for (const e of due) {
      if (!this.mailer) {
        await this.db.query(`UPDATE email_outbox SET status = 'skipped', last_error = 'No email provider configured' WHERE id = $1`, [e.id]);
        continue;
      }
      try {
        const sent = await this.mailer.send({ to: e.to_email, subject: e.subject, html: e.html, text: e.text });
        await this.db.query(`UPDATE email_outbox SET status = 'sent', sent_at = now(), attempts = attempts + 1, provider_id = $2, last_error = NULL WHERE id = $1`, [e.id, sent.id]);
      } catch (err) {
        const attempts = e.attempts + 1;
        const message = err instanceof Error ? err.message : String(err);
        const giveUp = attempts > BACKOFF_MIN.length;
        await this.db.query(
          `UPDATE email_outbox SET attempts = $2, last_error = $3, status = $4, next_attempt_at = now() + make_interval(mins => $5) WHERE id = $1`,
          [e.id, attempts, message.slice(0, 500), giveUp ? 'failed' : 'pending', BACKOFF_MIN[Math.min(attempts - 1, BACKOFF_MIN.length - 1)]],
        );
        this.log.warn(`email ${e.id} attempt ${attempts} failed: ${message}`);
      }
    }
    return due.length;
  }
}
