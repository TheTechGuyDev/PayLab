import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { createHmac } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import type { INestApplication } from '@nestjs/common';
import { createApp, resetDb } from './helpers';
import { EventsService } from '../events/events.service';
import { PaymentsService } from '../payments/payments.service';
import { PayoutsService } from '../payouts/payouts.service';
import { LedgerService } from '../ledger/ledger.service';
import { DbService } from '../db/db.service';

interface Hook {
  headers: Record<string, string>;
  body: string;
}

describe('payments, virtual accounts, webhooks, payouts, refunds, settlements', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let sk: string;
  let session: string;
  let businessId: string;
  let hookServer: Server;
  let hookUrl: string;
  let hookSecret: string;
  const hooks: Hook[] = [];
  let hookStatus = 200;

  const api = (method: 'get' | 'post', path: string, key = sk) => http[method](path).set('Authorization', `Bearer ${key}`);
  const balance = async () => (await api('get', '/v1/balance').expect(200)).body;
  const later = (seconds: number) => new Date(Date.now() + seconds * 1000);

  async function newBusiness(email: string) {
    const res = await http.post('/auth/signup').send({ first_name: 'T', last_name: 'H', business_name: 'Ade Stores', industry: 'ecommerce', email, password: 'a-long-password-123' }).expect(201);
    return res.body;
  }

  before(async () => {
    await resetDb();
    app = await createApp();
    http = request(app.getHttpServer());
    hookServer = createServer((req, res) => {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        hooks.push({ headers: req.headers as Record<string, string>, body });
        res.statusCode = hookStatus;
        res.end('ok');
      });
    });
    await new Promise<void>((r) => hookServer.listen(0, '127.0.0.1', r));
    hookUrl = `http://127.0.0.1:${(hookServer.address() as AddressInfo).port}/hook`;
    const b = await newBusiness('owner@ade.example');
    sk = b.keys.secret_key;
    session = b.token;
    businessId = b.business.id;
  });
  after(async () => {
    hookServer.close();
    await app.close();
  });

  it('registers a webhook endpoint and shows the secret once', async () => {
    const res = await http.post('/dashboard/webhooks/test').set('Authorization', `Bearer ${session}`).send({ url: hookUrl }).expect(201);
    assert.match(res.body.secret, /^whsec_/);
    hookSecret = res.body.secret;
    const list = await http.get('/dashboard/webhooks').set('Authorization', `Bearer ${session}`).expect(200);
    assert.ok(!JSON.stringify(list.body).includes(hookSecret));
  });

  let paymentId: string;
  let accountNumber: string;

  it('creates a payment with a checkout link and a bank account to pay into', async () => {
    const res = await api('post', '/v1/payments').send({ amount: 4_500_000, email: 'Buyer@Example.com', reference: 'order_1001', metadata: { order_id: '1001' } }).expect(201);
    assert.equal(res.body.status, 'pending');
    assert.equal(res.body.email, 'buyer@example.com');
    assert.match(res.body.checkout_url, /checkout\/\?payment=pay_/);
    assert.match(res.body.bank_transfer.account_number, /^99\d{8}$/);
    paymentId = res.body.id;
    accountNumber = res.body.bank_transfer.account_number;
  });

  it('rejects a repeated reference and bad input', async () => {
    assert.equal((await api('post', '/v1/payments').send({ amount: 4_500_000, email: 'b@x.example', reference: 'order_1001' }).expect(409)).body.error.code, 'duplicate_reference');
    assert.equal((await api('post', '/v1/payments').send({ amount: 50, email: 'b@x.example' }).expect(400)).body.error.param, 'amount');
    assert.equal((await api('post', '/v1/payments').send({ amount: 10_000, email: 'not-an-email' }).expect(400)).body.error.param, 'email');
  });

  it('replays the same response for a retried Idempotency-Key', async () => {
    const body = { amount: 250_000, email: 'b@x.example' };
    const first = await api('post', '/v1/payments').set('Idempotency-Key', 'retry-1').send(body).expect(201);
    const second = await api('post', '/v1/payments').set('Idempotency-Key', 'retry-1').send(body).expect(201);
    assert.equal(second.body.id, first.body.id);
    assert.equal(second.headers['idempotent-replayed'], 'true');
    const clash = await api('post', '/v1/payments').set('Idempotency-Key', 'retry-1').send({ ...body, amount: 999_999 }).expect(409);
    assert.equal(clash.body.error.code, 'idempotency_key_reused');
  });

  it('marks the payment succeeded only when the exact amount arrives', async () => {
    const credit = await api('post', `/v1/test/virtual-accounts/${accountNumber}/credit`).send({ amount: 4_500_000, sender_name: 'Chioma Okeke' }).expect(201);
    assert.equal(credit.body.payment.status, 'succeeded');
    const v = await api('get', '/v1/payments/verify/order_1001').expect(200);
    assert.equal(v.body.status, 'succeeded');
    assert.equal(v.body.channel, 'bank_transfer');
    assert.equal(v.body.fee, 45_000); // 1%
    assert.deepEqual(await balance(), { currency: 'NGN', available: 0, pending: 4_455_000, reserved: 0, mode: 'test' });
  });

  it('ignores the same bank transfer delivered twice', async () => {
    const payments = app.get(PaymentsService);
    const p = await api('post', '/v1/payments').send({ amount: 1_000_000, email: 'b@x.example' }).expect(201);
    const input = { accountNumber: p.body.bank_transfer.account_number, amount: 1_000_000, sessionId: 'NIP000111' };
    assert.equal((await payments.receiveCredit(input)).duplicate, false);
    assert.equal((await payments.receiveCredit(input)).duplicate, true);
    assert.equal((await balance()).pending, 4_455_000 + 990_000);
  });

  it('holds a wrong amount for review instead of guessing', async () => {
    const p = await api('post', '/v1/payments').send({ amount: 2_000_000, email: 'b@x.example' }).expect(201);
    const c = await api('post', `/v1/test/virtual-accounts/${p.body.bank_transfer.account_number}/credit`).send({ amount: 1_500_000 }).expect(201);
    assert.equal(c.body.payment.status, 'requires_review');
    assert.equal((await balance()).reserved, 1_500_000);
  });

  it('caps fees: 1% capped at ₦1,000 on transfers, ₦250 on static accounts', async () => {
    const big = await api('post', '/v1/payments').send({ amount: 50_000_000, email: 'b@x.example', reference: 'big' }).expect(201);
    await api('post', `/v1/test/virtual-accounts/${big.body.bank_transfer.account_number}/credit`).send({ amount: 50_000_000 }).expect(201);
    assert.equal((await api('get', '/v1/payments/verify/big').expect(200)).body.fee, 100_000);

    const va = await api('post', '/v1/virtual-accounts').send({ type: 'static', customer: { email: 'ada@example.com', name: 'Ada Obi', bvn: '22222222222' }, reference: 'user_4412' }).expect(201);
    assert.equal(va.body.type, 'static');
    assert.match(va.body.account_name, /Ada Obi/);
    const again = await api('post', '/v1/virtual-accounts').send({ type: 'static', customer: { email: 'ada@example.com', name: 'Ada Obi', bvn: '22222222222' }, reference: 'user_4412' }).expect(201);
    assert.equal(again.body.id, va.body.id);
    const credit = await api('post', `/v1/test/virtual-accounts/${va.body.account_number}/credit`).send({ amount: 10_000_000 }).expect(201);
    assert.equal(credit.body.payment.fee, 25_000);
    assert.equal(credit.body.payment.channel, 'virtual_account');
    const credits = await api('get', `/v1/virtual-accounts/${va.body.id}/credits`).expect(200);
    assert.equal(credits.body.data.length, 1);
  });

  it('delivers signed webhooks and retries failures', async () => {
    const events = app.get(EventsService);
    await events.dispatchDue();
    const types = hooks.map((h) => JSON.parse(h.body).type);
    assert.ok(types.includes('payment.succeeded'));
    assert.ok(types.includes('payment.requires_review'));
    assert.ok(types.includes('virtual_account.credited'));
    for (const h of hooks) {
      const expected = createHmac('sha256', hookSecret).update(`${h.headers['x-paylab-timestamp']}.${h.body}`).digest('hex');
      assert.equal(h.headers['x-paylab-signature'], expected);
    }
    // A failing endpoint is retried later, not dropped.
    hookStatus = 500;
    await api('post', '/v1/payments').send({ amount: 300_001, email: 'b@x.example', reference: 'fails' }).expect(201);
    const fail = (await api('get', '/v1/payments/verify/fails').expect(200)).body.id;
    await api('post', `/v1/test/payments/${fail}/complete`).send({ outcome: 'succeeded' }).expect(200);
    await events.dispatchDue();
    const d = await app.get(DbService).one<{ status: string; attempts: number }>(`SELECT d.status, d.attempts FROM webhook_deliveries d JOIN events e ON e.id = d.event_id WHERE e.type = 'payment.failed'`);
    assert.deepEqual({ status: d!.status, attempts: d!.attempts }, { status: 'pending', attempts: 1 });
    hookStatus = 200;
  });

  it('only pays out from available balance', async () => {
    const res = await api('post', '/v1/payouts').send({ amount: 500_000, bank_code: '058', account_number: '0123456789', reference: 'po_early' }).expect(422);
    assert.equal(res.body.error.code, 'insufficient_balance');
  });

  it('settles pending money to available', async () => {
    const before = await balance();
    const res = await api('post', '/v1/test/settlements/run').expect(200);
    assert.equal(res.body.data[0].status, 'settled_to_balance');
    const after = await balance();
    assert.equal(after.pending, 0);
    assert.equal(after.available, before.pending);
  });

  it('sends a payout and charges the payout fee', async () => {
    const start = (await balance()).available;
    const res = await api('post', '/v1/payouts').send({ amount: 500_000, bank_code: '058', account_number: '0123456789', reference: 'po_1', narration: 'Vendor' }).expect(201);
    assert.equal(res.body.status, 'succeeded');
    assert.equal(res.body.fee, 1_000);
    assert.equal(res.body.recipient.account_name, 'TEST BENEFICIARY');
    assert.equal((await balance()).available, start - 501_000);
    const same = await api('post', '/v1/payouts').send({ amount: 500_000, bank_code: '058', account_number: '0123456789', reference: 'po_1' }).expect(201);
    assert.equal(same.body.id, res.body.id); // the reference protects against double payouts
    assert.equal((await balance()).available, start - 501_000);
  });

  it('gives the money back when a payout fails or is reversed', async () => {
    const start = (await balance()).available;
    const failed = await api('post', '/v1/payouts').send({ amount: 200_001, bank_code: '058', account_number: '0123456789', reference: 'po_fail' }).expect(201);
    assert.equal(failed.body.status, 'failed');
    assert.equal((await balance()).available, start);

    const rev = await api('post', '/v1/payouts').send({ amount: 300_000, bank_code: '058', account_number: '0000000008', reference: 'po_rev' }).expect(201);
    assert.equal(rev.body.status, 'succeeded');
    await app.get(PayoutsService).sweep(later(31));
    assert.equal((await api('get', `/v1/payouts/${rev.body.id}`).expect(200)).body.status, 'reversed');
    assert.equal((await balance()).available, start);
  });

  it('keeps a timed-out payout processing until the bank answers', async () => {
    const res = await api('post', '/v1/payouts').send({ amount: 200_002, bank_code: '058', account_number: '0123456789', reference: 'po_slow' }).expect(201);
    assert.equal(res.body.status, 'processing');
    await app.get(PayoutsService).sweep(later(61));
    assert.equal((await api('get', `/v1/payouts/${res.body.id}`).expect(200)).body.status, 'succeeded');
  });

  it('checks account names before paying', async () => {
    assert.equal((await api('post', '/v1/accounts/resolve').send({ bank_code: '058', account_number: '0000000001' }).expect(200)).body.account_name, 'Test Customer');
    assert.equal((await api('post', '/v1/payouts').send({ amount: 100_000, bank_code: '058', account_number: '0000000009', reference: 'po_nf' }).expect(422)).body.error.code, 'account_not_found');
    assert.equal((await api('post', '/v1/payouts').send({ amount: 100_000, bank_code: '058', account_number: '0123456789', reference: 'po_nm', account_name: 'Someone Else' }).expect(422)).body.error.code, 'name_mismatch');
    assert.equal((await api('post', '/v1/payouts').send({ amount: 100_000, bank_code: '000', account_number: '0123456789', reference: 'po_bc' }).expect(400)).body.error.code, 'invalid_bank_code');
  });

  it('handles bulk payouts item by item', async () => {
    const res = await api('post', '/v1/payouts/bulk').send({
      reference: 'drivers_1',
      payouts: [
        { amount: 150_000, bank_code: '058', account_number: '0123456789', reference: 'drv_1' },
        { amount: 150_000, bank_code: '044', account_number: '0000000009', reference: 'drv_2' },
      ],
    }).expect(201);
    assert.equal(res.body.accepted, 1);
    assert.equal(res.body.items[1].error.code, 'account_not_found');
  });

  it('refunds part, then the rest, and never more', async () => {
    const start = (await balance()).available;
    const r1 = await api('post', '/v1/refunds').send({ payment: 'order_1001', amount: 1_500_000, reason: 'Out of stock' }).expect(201);
    assert.equal(r1.body.status, 'processed');
    assert.equal((await api('get', '/v1/payments/verify/order_1001').expect(200)).body.status, 'partially_refunded');
    await api('post', '/v1/refunds').send({ payment: 'order_1001' }).expect(201);
    assert.equal((await api('get', '/v1/payments/verify/order_1001').expect(200)).body.status, 'refunded');
    assert.equal((await api('post', '/v1/refunds').send({ payment: 'order_1001', amount: 1 }).expect(422)).body.error.code, 'not_refundable');
    assert.equal((await balance()).available, start - 4_500_000);
  });

  it('splits marketplace payments to sellers at settlement', async () => {
    const sub = await api('post', '/v1/subaccounts').send({ business_name: 'Mama Put Kitchen', bank_code: '058', account_number: '0123456789' }).expect(201);
    const p = await api('post', '/v1/payments').send({ amount: 1_200_000, email: 'b@x.example', reference: 'mkt_1', split: [{ subaccount: sub.body.id, amount: 1_050_000 }] }).expect(201);
    await api('post', `/v1/test/payments/${p.body.id}/complete`).send({ outcome: 'succeeded' }).expect(200);
    await api('post', '/v1/test/settlements/run').expect(200);
    const split = await app.get(DbService).one<{ amount: string; status: string }>(`SELECT amount, status FROM payouts WHERE reference = $1`, [`split_${p.body.id}_0`]);
    assert.deepEqual({ amount: Number(split!.amount), status: split!.status }, { amount: 1_050_000, status: 'succeeded' });
  });

  it('settles to the merchant bank account when one is set', async () => {
    await http.put('/dashboard/settlement-account').set('Authorization', `Bearer ${session}`).send({ bank_code: '035', account_number: '0123456789' }).expect(200);
    const p = await api('post', '/v1/payments').send({ amount: 1_000_000, email: 'b@x.example' }).expect(201);
    await api('post', `/v1/test/payments/${p.body.id}/complete`).send({ outcome: 'succeeded' }).expect(200);
    const res = await api('post', '/v1/test/settlements/run').expect(200);
    assert.equal(res.body.data[0].status, 'paid');
    assert.equal((await balance()).available, 0);
  });

  it('runs the hosted checkout flow', async () => {
    const p = await api('post', '/v1/payments').send({ amount: 750_000, email: 'b@x.example', callback_url: 'https://shop.example/done' }).expect(201);
    const view = await http.get(`/checkout/payments/${p.body.id}`).expect(200);
    assert.equal(view.body.merchant, 'Ade Stores');
    assert.equal(view.body.status, 'pending');
    assert.equal(view.body.metadata, undefined); // only safe fields
    const paid = await http.post(`/checkout/payments/${p.body.id}/simulate`).send({ outcome: 'paid', channel: 'card' }).expect(200);
    assert.equal(paid.body.status, 'succeeded');
    assert.equal((await api('get', `/v1/payments/${p.body.id}`).expect(200)).body.fee, 11_250); // card 1.5%
    await http.get('/checkout/payments/pay_doesnotexist').expect(404);
  });

  it('expires unpaid payments and resolves simulated timeouts', async () => {
    const payments = app.get(PaymentsService);
    const slow = await api('post', '/v1/payments').send({ amount: 300_002, email: 'b@x.example' }).expect(201);
    const r = await api('post', `/v1/test/payments/${slow.body.id}/complete`).send({ outcome: 'succeeded' }).expect(200);
    assert.equal(r.body.status, 'processing');
    const old = await api('post', '/v1/payments').send({ amount: 300_000, email: 'b@x.example', expires_in: 300 }).expect(201);
    await payments.sweep(later(301));
    assert.equal((await api('get', `/v1/payments/${slow.body.id}`).expect(200)).body.status, 'succeeded');
    assert.equal((await api('get', `/v1/payments/${old.body.id}`).expect(200)).body.status, 'expired');
  });

  it('keeps every business separate', async () => {
    const other = await newBusiness('other@biz.example');
    await api('get', `/v1/payments/${paymentId}`, other.keys.secret_key).expect(404);
    await api('post', `/v1/test/virtual-accounts/${accountNumber}/credit`, other.keys.secret_key).send({ amount: 100 }).expect(404);
    assert.equal((await api('get', '/v1/payments', other.keys.secret_key).expect(200)).body.data.length, 0);
  });

  it('pages through lists', async () => {
    const first = await api('get', '/v1/payments?limit=3').expect(200);
    assert.equal(first.body.data.length, 3);
    assert.equal(first.body.has_more, true);
    const next = await api('get', `/v1/payments?limit=3&cursor=${first.body.next_cursor}`).expect(200);
    assert.notEqual(next.body.data[0].id, first.body.data[2].id);
  });

  it('keeps the whole ledger balanced', async () => {
    const ledger = app.get(LedgerService);
    assert.deepEqual(await ledger.verifyBalances(), []);
    const sum = await app.get(DbService).one<{ total: string }>('SELECT COALESCE(SUM(net_debit),0) AS total FROM ledger_balances');
    assert.equal(Number(sum!.total), 0);
    void businessId;
  });
});
