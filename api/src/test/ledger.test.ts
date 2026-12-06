import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { INestApplication } from '@nestjs/common';
import { createApp, resetDb } from './helpers';
import { LedgerService } from '../ledger/ledger.service';
import { DbService } from '../db/db.service';

describe('double-entry ledger', () => {
  let app: INestApplication;
  let ledger: LedgerService;
  let db: DbService;
  const biz = 'biz_TEST_LEDGER';

  before(async () => {
    await resetDb();
    app = await createApp();
    ledger = app.get(LedgerService);
    db = app.get(DbService);
    await db.query(`INSERT INTO businesses (id, name, industry) VALUES ($1, 'Ledger Test Ltd', 'ecommerce')`, [biz]);
    await ledger.openMerchantAccounts(biz, 'test');
  });
  after(() => app.close());

  const collect = (sourceId: string, amount: number, fee: number) =>
    ledger.post({
      mode: 'test',
      eventType: 'payment.succeeded',
      sourceId,
      lines: [
        { account: { businessId: null, kind: 'bank_settlement' }, direction: 'debit', amount },
        { account: { businessId: biz, kind: 'merchant_pending' }, direction: 'credit', amount: amount - fee },
        { account: { businessId: null, kind: 'fee_revenue' }, direction: 'credit', amount: fee },
      ],
    });

  it('records a payment and shows it as pending', async () => {
    await collect('pay_1', 4_500_000, 45_000);
    const b = await ledger.balances(biz, 'test');
    assert.equal(b.pending, 4_455_000);
    assert.equal(b.available, 0);
    assert.equal(await ledger.platformBalance('test', 'fee_revenue'), 45_000);
    assert.equal(await ledger.platformBalance('test', 'bank_settlement'), 4_500_000);
  });

  it('never posts the same event twice', async () => {
    const again = await collect('pay_1', 4_500_000, 45_000);
    assert.equal(again.duplicate, true);
    assert.equal((await ledger.balances(biz, 'test')).pending, 4_455_000);
  });

  it('rejects an entry that does not balance', async () => {
    await assert.rejects(
      ledger.post({
        mode: 'test',
        eventType: 'bad',
        sourceId: 'x1',
        lines: [
          { account: { businessId: null, kind: 'bank_settlement' }, direction: 'debit', amount: 100 },
          { account: { businessId: biz, kind: 'merchant_pending' }, direction: 'credit', amount: 99 },
        ],
      }),
      /does not balance/,
    );
  });

  it('blocks the database from saving an unbalanced entry even if code tries', async () => {
    await assert.rejects(
      db.tx(async (c) => {
        await c.query(`INSERT INTO journal_entries (id, mode, event_type, source_id) VALUES ('je_raw', 'test', 'raw', 'raw')`);
        const acct = await c.query(`SELECT id FROM ledger_accounts WHERE business_id = $1 AND kind = 'merchant_pending'`, [biz]);
        await c.query(`INSERT INTO ledger_postings (entry_id, account_id, direction, amount) VALUES ('je_raw', $1, 'debit', 500), ('je_raw', $1, 'credit', 400)`, [acct.rows[0].id]);
      }),
      /does not balance/,
    );
  });

  it('settles pending to available, and refuses to overdraw', async () => {
    await ledger.post({
      mode: 'test',
      eventType: 'settlement.released',
      sourceId: 'st_1',
      lines: [
        { account: { businessId: biz, kind: 'merchant_pending' }, direction: 'debit', amount: 4_455_000 },
        { account: { businessId: biz, kind: 'merchant_available' }, direction: 'credit', amount: 4_455_000 },
      ],
    });
    assert.deepEqual(await ledger.balances(biz, 'test'), { currency: 'NGN', available: 4_455_000, pending: 0, reserved: 0 });

    await assert.rejects(
      ledger.post({
        mode: 'test',
        eventType: 'payout.created',
        sourceId: 'po_too_big',
        lines: [
          { account: { businessId: biz, kind: 'merchant_available' }, direction: 'debit', amount: 5_000_000 },
          { account: { businessId: null, kind: 'payout_clearing' }, direction: 'credit', amount: 5_000_000 },
        ],
      }),
      /balance is too low/,
    );
    assert.equal((await ledger.balances(biz, 'test')).available, 4_455_000);
  });

  it('keeps history append-only', async () => {
    await assert.rejects(db.query(`UPDATE ledger_postings SET amount = 1`), /append-only/);
    await assert.rejects(db.query(`DELETE FROM journal_entries`), /append-only/);
  });

  it('cached balances always match the postings', async () => {
    assert.deepEqual(await ledger.verifyBalances(), []);
  });

  it('stays correct under concurrent postings', async () => {
    await Promise.all(Array.from({ length: 20 }, (_, i) => collect(`pay_c${i}`, 100_000, 1_000)));
    assert.equal((await ledger.balances(biz, 'test')).pending, 20 * 99_000);
    assert.deepEqual(await ledger.verifyBalances(), []);
  });
});
