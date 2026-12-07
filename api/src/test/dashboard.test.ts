import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import type { INestApplication } from '@nestjs/common';
import { createApp, resetDb } from './helpers';
import { DbService } from '../db/db.service';
import { totpCode } from '../common/crypto';

describe('dashboard data, payment links and admin console', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let token: string;
  let sk: string;
  const auth = () => ({ Authorization: `Bearer ${token}` });

  before(async () => {
    await resetDb();
    app = await createApp();
    http = request(app.getHttpServer());
    const res = await http.post('/auth/signup').send({ first_name: 'Temidayo', last_name: 'Hassan', business_name: 'Ade Stores', industry: 'ecommerce', email: 'owner@ade.example', password: 'a-long-password-123' }).expect(201);
    token = res.body.token;
    sk = res.body.keys.secret_key;
  });
  after(() => app.close());

  let slug: string;

  it('creates a payment link and lets a customer pay through it', async () => {
    const link = await http.post('/dashboard/data/test/payment-links').set(auth()).send({ name: 'Delivery fee, Lagos', amount: 250_000 }).expect(201);
    slug = link.body.slug;
    assert.match(slug, /^delivery-fee-lagos-[0-9a-f]{6}$/);
    const view = await http.get(`/checkout/links/${slug}`).expect(200);
    assert.deepEqual({ merchant: view.body.merchant, amount: view.body.amount, active: view.body.active }, { merchant: 'Ade Stores', amount: 250_000, active: true });
    const pay = await http.post(`/checkout/links/${slug}/pay`).send({ email: 'buyer@example.com', name: 'Bola' }).expect(201);
    await http.post(`/checkout/payments/${pay.body.payment}/simulate`).send({ outcome: 'paid' }).expect(200);
    const list = await http.get('/dashboard/data/test/payment-links').set(auth()).expect(200);
    assert.equal(list.body.data[0].payments, 1);
    assert.equal(list.body.data[0].collected, 250_000);
  });

  it('turns a link off', async () => {
    const list = await http.get('/dashboard/data/test/payment-links').set(auth()).expect(200);
    await http.patch(`/dashboard/data/test/payment-links/${list.body.data[0].id}`).set(auth()).send({ active: false }).expect(200);
    assert.equal((await http.post(`/checkout/links/${slug}/pay`).send({ email: 'b@x.example' }).expect(422)).body.error.code, 'payment_link_inactive');
  });

  it('lets customers choose the amount on open links', async () => {
    const link = await http.post('/dashboard/data/test/payment-links').set(auth()).send({ name: 'Donations' }).expect(201);
    await http.post(`/checkout/links/${link.body.slug}/pay`).send({ email: 'b@x.example' }).expect(400);
    await http.post(`/checkout/links/${link.body.slug}/pay`).send({ email: 'b@x.example', amount: 500_000 }).expect(201);
  });

  it('shows a summary on the home page', async () => {
    const res = await http.get('/dashboard/data/test/summary').set(auth()).expect(200);
    assert.equal(res.body.collected_today, 250_000);
    assert.equal(res.body.payments_today, 1);
    assert.equal(res.body.last_7_days.length, 7);
    assert.equal(res.body.balances.pending, 247_500);
  });

  it('lists the same data as the API', async () => {
    const fromDash = await http.get('/dashboard/data/test/payments').set(auth()).expect(200);
    const fromApi = await http.get('/v1/payments').set('Authorization', `Bearer ${sk}`).expect(200);
    assert.deepEqual(fromDash.body.data.map((p: { id: string }) => p.id), fromApi.body.data.map((p: { id: string }) => p.id));
  });

  it('simulates a transfer from the Developers page', async () => {
    const va = await http.post('/dashboard/data/test/virtual-accounts').set(auth()).send({ type: 'static', customer: { email: 'ada@example.com', name: 'Ada Obi', bvn: '22222222222' } }).expect(201);
    const res = await http.post(`/dashboard/data/test/test/credit/${va.body.account_number}`).set(auth()).send({ amount: 1_000_000 }).expect(201);
    assert.equal(res.body.payment.status, 'succeeded');
  });

  it('needs the 2FA code for payouts once 2FA is on', async () => {
    await http.post('/dashboard/data/test/test/settlements/run').set(auth()).expect(200);
    const setup = await http.post('/dashboard/2fa/setup').set(auth()).expect(200);
    await http.post('/dashboard/2fa/enable').set(auth()).send({ code: totpCode(setup.body.secret) }).expect(200);
    const body = { amount: 100_000, bank_code: '058', account_number: '0123456789', reference: 'dash_po_1' };
    assert.equal((await http.post('/dashboard/data/test/payouts').set(auth()).send(body).expect(400)).body.error.code, 'invalid_code');
    const ok = await http.post('/dashboard/data/test/payouts').set(auth()).send({ ...body, code: totpCode(setup.body.secret) }).expect(201);
    assert.equal(ok.body.status, 'succeeded');
  });

  it('blocks money actions in live mode', async () => {
    const res = await http.post('/dashboard/data/live/payment-links').set(auth()).send({ name: 'Live link' }).expect(403);
    assert.equal(res.body.error.code, 'live_mode_not_enabled');
  });

  it('keeps the admin console for staff only', async () => {
    assert.equal((await http.get('/admin/overview').set(auth()).expect(403)).body.error.code, 'not_staff');
    await app.get(DbService).query(`UPDATE users SET staff_role = 'super_admin' WHERE email = 'owner@ade.example'`);
    const o = await http.get('/admin/overview').set(auth()).expect(200);
    assert.equal(o.body.merchants, 1);
    assert.ok(o.body.fee_revenue_total > 0);
    const l = await http.get('/admin/ledger').set(auth()).expect(200);
    assert.equal(l.body.balanced, true);
    const a = await http.get('/admin/audit').set(auth()).expect(200);
    assert.equal(a.body.chain_intact, true);
  });

  it('lets staff accept a payment held for review', async () => {
    const p = await http.post('/v1/payments').set('Authorization', `Bearer ${sk}`).send({ amount: 2_000_000, email: 'b@x.example' }).expect(201);
    await http.post(`/v1/test/virtual-accounts/${p.body.bank_transfer.account_number}/credit`).set('Authorization', `Bearer ${sk}`).send({ amount: 1_800_000 }).expect(201);
    const reviews = await http.get('/admin/reviews').set(auth()).expect(200);
    assert.equal(reviews.body.data.length, 1);
    const done = await http.post(`/admin/reviews/${p.body.id}`).set(auth()).send({ action: 'accept', note: 'Customer confirmed' }).expect(200);
    assert.equal(done.body.status, 'succeeded');
    assert.equal(done.body.fee, 18_000);
    assert.equal((await http.get('/admin/ledger').set(auth()).expect(200)).body.balanced, true);
  });
});
