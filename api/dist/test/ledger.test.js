"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_test_1 = require("node:test");
const strict_1 = __importDefault(require("node:assert/strict"));
const helpers_1 = require("./helpers");
const ledger_service_1 = require("../ledger/ledger.service");
const db_service_1 = require("../db/db.service");
(0, node_test_1.describe)('double-entry ledger', () => {
    let app;
    let ledger;
    let db;
    const biz = 'biz_TEST_LEDGER';
    (0, node_test_1.before)(async () => {
        await (0, helpers_1.resetDb)();
        app = await (0, helpers_1.createApp)();
        ledger = app.get(ledger_service_1.LedgerService);
        db = app.get(db_service_1.DbService);
        await db.query(`INSERT INTO businesses (id, name, industry) VALUES ($1, 'Ledger Test Ltd', 'ecommerce')`, [biz]);
        await ledger.openMerchantAccounts(biz, 'test');
    });
    (0, node_test_1.after)(() => app.close());
    const collect = (sourceId, amount, fee) => ledger.post({
        mode: 'test',
        eventType: 'payment.succeeded',
        sourceId,
        lines: [
            { account: { businessId: null, kind: 'bank_settlement' }, direction: 'debit', amount },
            { account: { businessId: biz, kind: 'merchant_pending' }, direction: 'credit', amount: amount - fee },
            { account: { businessId: null, kind: 'fee_revenue' }, direction: 'credit', amount: fee },
        ],
    });
    (0, node_test_1.it)('records a payment and shows it as pending', async () => {
        await collect('pay_1', 4_500_000, 45_000);
        const b = await ledger.balances(biz, 'test');
        strict_1.default.equal(b.pending, 4_455_000);
        strict_1.default.equal(b.available, 0);
        strict_1.default.equal(await ledger.platformBalance('test', 'fee_revenue'), 45_000);
        strict_1.default.equal(await ledger.platformBalance('test', 'bank_settlement'), 4_500_000);
    });
    (0, node_test_1.it)('never posts the same event twice', async () => {
        const again = await collect('pay_1', 4_500_000, 45_000);
        strict_1.default.equal(again.duplicate, true);
        strict_1.default.equal((await ledger.balances(biz, 'test')).pending, 4_455_000);
    });
    (0, node_test_1.it)('rejects an entry that does not balance', async () => {
        await strict_1.default.rejects(ledger.post({
            mode: 'test',
            eventType: 'bad',
            sourceId: 'x1',
            lines: [
                { account: { businessId: null, kind: 'bank_settlement' }, direction: 'debit', amount: 100 },
                { account: { businessId: biz, kind: 'merchant_pending' }, direction: 'credit', amount: 99 },
            ],
        }), /does not balance/);
    });
    (0, node_test_1.it)('blocks the database from saving an unbalanced entry even if code tries', async () => {
        await strict_1.default.rejects(db.tx(async (c) => {
            await c.query(`INSERT INTO journal_entries (id, mode, event_type, source_id) VALUES ('je_raw', 'test', 'raw', 'raw')`);
            const acct = await c.query(`SELECT id FROM ledger_accounts WHERE business_id = $1 AND kind = 'merchant_pending'`, [biz]);
            await c.query(`INSERT INTO ledger_postings (entry_id, account_id, direction, amount) VALUES ('je_raw', $1, 'debit', 500), ('je_raw', $1, 'credit', 400)`, [acct.rows[0].id]);
        }), /does not balance/);
    });
    (0, node_test_1.it)('settles pending to available, and refuses to overdraw', async () => {
        await ledger.post({
            mode: 'test',
            eventType: 'settlement.released',
            sourceId: 'st_1',
            lines: [
                { account: { businessId: biz, kind: 'merchant_pending' }, direction: 'debit', amount: 4_455_000 },
                { account: { businessId: biz, kind: 'merchant_available' }, direction: 'credit', amount: 4_455_000 },
            ],
        });
        strict_1.default.deepEqual(await ledger.balances(biz, 'test'), { currency: 'NGN', available: 4_455_000, pending: 0, reserved: 0 });
        await strict_1.default.rejects(ledger.post({
            mode: 'test',
            eventType: 'payout.created',
            sourceId: 'po_too_big',
            lines: [
                { account: { businessId: biz, kind: 'merchant_available' }, direction: 'debit', amount: 5_000_000 },
                { account: { businessId: null, kind: 'payout_clearing' }, direction: 'credit', amount: 5_000_000 },
            ],
        }), /balance is too low/);
        strict_1.default.equal((await ledger.balances(biz, 'test')).available, 4_455_000);
    });
    (0, node_test_1.it)('keeps history append-only', async () => {
        await strict_1.default.rejects(db.query(`UPDATE ledger_postings SET amount = 1`), /append-only/);
        await strict_1.default.rejects(db.query(`DELETE FROM journal_entries`), /append-only/);
    });
    (0, node_test_1.it)('cached balances always match the postings', async () => {
        strict_1.default.deepEqual(await ledger.verifyBalances(), []);
    });
    (0, node_test_1.it)('stays correct under concurrent postings', async () => {
        await Promise.all(Array.from({ length: 20 }, (_, i) => collect(`pay_c${i}`, 100_000, 1_000)));
        strict_1.default.equal((await ledger.balances(biz, 'test')).pending, 20 * 99_000);
        strict_1.default.deepEqual(await ledger.verifyBalances(), []);
    });
});
//# sourceMappingURL=ledger.test.js.map