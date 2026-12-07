import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import type { INestApplication } from '@nestjs/common';
import { createApp, resetDb } from './helpers';
import { DbService } from '../db/db.service';
import { EmailService, type Mailer } from '../email/email.service';

describe('email receipts', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let sk: string;
  let db: DbService;
  let email: EmailService;
  const sent: { to: string; subject: string; html: string }[] = [];
  let failNext = 0;

  const fake: Mailer = {
    async send(m) {
      if (failNext > 0) {
        failNext--;
        throw new Error('provider down');
      }
      sent.push(m);
      return { id: `msg_${sent.length}` };
    },
  };
  const api = (method: 'get' | 'post', path: string) => http[method](path).set('Authorization', `Bearer ${sk}`);
  const outbox = () => db.query<{ kind: string; to_email: string; status: string; attempts: number; subject: string }>('SELECT kind, to_email, status, attempts, subject FROM email_outbox ORDER BY kind');

  before(async () => {
    await resetDb();
    app = await createApp();
    http = request(app.getHttpServer());
    db = app.get(DbService);
    email = app.get(EmailService);
    const res = await http
      .post('/auth/signup')
      .send({ first_name: 'Ada', last_name: 'O', business_name: 'Ada <Fashion> & Co', industry: 'ecommerce', email: 'owner@ada.example', password: 'a-long-password-123' })
      .expect(201);
    sk = res.body.keys.secret_key;
  });
  after(() => app.close());

  it('queues a payer receipt and a merchant alert once per successful payment', async () => {
    const p = (await api('post', '/v1/payments').send({ amount: 2_500_000, email: 'buyer@example.com', reference: 'ord_1' }).expect(201)).body;
    await api('post', `/v1/test/payments/${p.id}/complete`).send({ outcome: 'succeeded', channel: 'card' }).expect(200);
    // Completing again must not queue more emails.
    await api('post', `/v1/test/payments/${p.id}/complete`).send({ outcome: 'succeeded', channel: 'card' });
    const rows = await outbox();
    assert.deepEqual(rows.map((r) => [r.kind, r.to_email]), [
      ['payment_merchant_alert', 'owner@ada.example'],
      ['payment_receipt', 'buyer@example.com'],
    ]);
    assert.match(rows[1].subject, /Your receipt from Ada <Fashion> & Co: ₦25,000\.00/);
  });

  it('sends through the provider, escapes merchant text, and marks them sent', async () => {
    email.mailer = fake;
    assert.equal(await email.dispatchDue(), 2);
    assert.equal(sent.length, 2);
    const receipt = sent.find((m) => m.to === 'buyer@example.com')!;
    assert.match(receipt.html, /Ada &lt;Fashion&gt; &amp; Co/);
    assert.doesNotMatch(receipt.html, /<Fashion>/);
    assert.match(receipt.html, /Test payment\. No real money moved\./);
    assert.match(receipt.html, /ord_1/);
    const alert = sent.find((m) => m.to === 'owner@ada.example')!;
    assert.match(alert.html, /You get/);
    assert.match(alert.html, /₦24,625\.00/); // 25,000 minus the 1.5% card fee of 375
    assert.ok((await outbox()).every((r) => r.status === 'sent'));
  });

  it('retries a failed send and skips cleanly when no provider is set', async () => {
    const p = (await api('post', '/v1/payments').send({ amount: 100_000, email: 'second@example.com', reference: 'ord_2' }).expect(201)).body;
    await api('post', `/v1/test/payments/${p.id}/complete`).send({ outcome: 'succeeded', channel: 'card' }).expect(200);
    failNext = 1;
    await email.dispatchDue();
    const retry = await db.one<{ status: string; attempts: number }>(`SELECT status, attempts FROM email_outbox WHERE status <> 'sent' ORDER BY attempts DESC LIMIT 1`);
    assert.deepEqual(retry, { status: 'pending', attempts: 1 });

    email.mailer = null;
    await db.query(`UPDATE email_outbox SET next_attempt_at = now() WHERE status = 'pending'`);
    await email.dispatchDue();
    const left = await db.query<{ status: string }>(`SELECT status FROM email_outbox WHERE status NOT IN ('sent')`);
    assert.ok(left.length > 0 && left.every((r) => r.status === 'skipped'));
  });
});
