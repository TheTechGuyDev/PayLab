"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.LedgerService = void 0;
const common_1 = require("@nestjs/common");
const db_service_1 = require("../db/db.service");
const ids_1 = require("../common/ids");
const errors_1 = require("../common/errors");
const NORMAL_SIDE = {
    merchant_pending: 'credit', // money PayLab owes the merchant (liability)
    merchant_available: 'credit',
    merchant_reserve: 'credit',
    bank_settlement: 'debit', // money sitting at the partner bank (asset)
    payout_clearing: 'debit', // money sent to the bank, not yet confirmed (asset)
    fee_revenue: 'credit', // PayLab income
};
const MERCHANT_KINDS = ['merchant_pending', 'merchant_available', 'merchant_reserve'];
const PLATFORM_KINDS = ['bank_settlement', 'payout_clearing', 'fee_revenue'];
/**
 * Double-entry ledger. Every money movement is one journal entry whose debits
 * equal its credits. History is append-only (enforced by the database).
 */
let LedgerService = class LedgerService {
    db;
    constructor(db) {
        this.db = db;
    }
    /** Create the merchant's ledger accounts for a mode (safe to call repeatedly). */
    async openMerchantAccounts(businessId, mode, client) {
        for (const kind of MERCHANT_KINDS)
            await this.ensureAccount(businessId, mode, kind, client);
    }
    async ensurePlatformAccounts(mode, client) {
        for (const kind of PLATFORM_KINDS)
            await this.ensureAccount(null, mode, kind, client);
    }
    async ensureAccount(businessId, mode, kind, client) {
        const existing = await this.db.one(`SELECT id FROM ledger_accounts WHERE COALESCE(business_id, '__platform__') = COALESCE($1, '__platform__') AND mode = $2 AND kind = $3 AND currency = 'NGN'`, [businessId, mode, kind], client);
        if (existing)
            return existing.id;
        const id = (0, ids_1.newId)('la');
        const inserted = await this.db.one(`INSERT INTO ledger_accounts (id, business_id, mode, kind, normal_side) VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT DO NOTHING RETURNING id`, [id, businessId, mode, kind, NORMAL_SIDE[kind]], client);
        if (inserted) {
            await this.db.query('INSERT INTO ledger_balances (account_id) VALUES ($1)', [id], client);
            return id;
        }
        return this.ensureAccount(businessId, mode, kind, client); // lost a race; read the winner
    }
    /**
     * Post a balanced journal entry. Idempotent on (eventType, sourceId): posting the
     * same event twice returns the first entry and changes nothing.
     * Merchant liability accounts may never go below zero.
     */
    async post(input, client) {
        if (input.lines.length < 2)
            throw new Error('a journal entry needs at least two lines');
        let net = 0;
        for (const l of input.lines) {
            if (!Number.isSafeInteger(l.amount) || l.amount <= 0)
                throw new Error(`invalid posting amount ${l.amount}`);
            net += l.direction === 'debit' ? l.amount : -l.amount;
        }
        if (net !== 0)
            throw new Error(`journal entry does not balance (difference ${net})`);
        const run = async (c) => {
            const entryId = (0, ids_1.newId)('je');
            const inserted = await c.query(`INSERT INTO journal_entries (id, mode, event_type, source_id, memo) VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (event_type, source_id) DO NOTHING RETURNING id`, [entryId, input.mode, input.eventType, input.sourceId, input.memo ?? null]);
            if (!inserted.rowCount) {
                const prev = await c.query('SELECT id FROM journal_entries WHERE event_type = $1 AND source_id = $2', [input.eventType, input.sourceId]);
                return { entryId: prev.rows[0].id, duplicate: true };
            }
            // Resolve accounts, then lock balances in a fixed order to avoid deadlocks.
            const resolved = [];
            for (const l of input.lines) {
                resolved.push({ ...l, accountId: await this.ensureAccount(l.account.businessId, input.mode, l.account.kind, c) });
            }
            const ids = [...new Set(resolved.map((r) => r.accountId))].sort();
            await c.query('SELECT account_id FROM ledger_balances WHERE account_id = ANY($1) ORDER BY account_id FOR UPDATE', [ids]);
            for (const r of resolved) {
                await c.query('INSERT INTO ledger_postings (entry_id, account_id, direction, amount) VALUES ($1,$2,$3,$4)', [entryId, r.accountId, r.direction, r.amount]);
                const delta = r.direction === 'debit' ? r.amount : -r.amount;
                await c.query('UPDATE ledger_balances SET net_debit = net_debit + $2, updated_at = now() WHERE account_id = $1', [r.accountId, delta]);
            }
            // Merchant balances (credit-normal) are overdrawn when net_debit > 0.
            const overdrawn = await c.query(`SELECT a.kind FROM ledger_balances b JOIN ledger_accounts a ON a.id = b.account_id
          WHERE b.account_id = ANY($1) AND a.business_id IS NOT NULL AND b.net_debit > 0`, [ids]);
            if (overdrawn.rowCount)
                throw errors_1.errors.unprocessable('insufficient_balance', 'Your balance is too low for this.');
            return { entryId, duplicate: false };
        };
        return client ? run(client) : this.db.tx(run);
    }
    async balances(businessId, mode) {
        const rows = await this.db.query(`SELECT a.kind, b.net_debit FROM ledger_accounts a JOIN ledger_balances b ON b.account_id = a.id
        WHERE a.business_id = $1 AND a.mode = $2`, [businessId, mode]);
        const get = (k) => 0 - Number(rows.find((r) => r.kind === k)?.net_debit ?? 0); // 0 - x avoids -0
        return { currency: 'NGN', available: get('merchant_available'), pending: get('merchant_pending'), reserved: get('merchant_reserve') };
    }
    async platformBalance(mode, kind) {
        const row = await this.db.one(`SELECT b.net_debit FROM ledger_accounts a JOIN ledger_balances b ON b.account_id = a.id WHERE a.business_id IS NULL AND a.mode = $1 AND a.kind = $2`, [mode, kind]);
        const net = Number(row?.net_debit ?? 0);
        return NORMAL_SIDE[kind] === 'debit' ? net : 0 - net;
    }
    /** Recompute every cached balance from postings; returns accounts that disagree. Used by reconciliation and tests. */
    async verifyBalances() {
        return this.db.query(`SELECT b.account_id AS "accountId", b.net_debit::bigint::int8 AS cached, COALESCE(SUM(CASE WHEN p.direction='debit' THEN p.amount ELSE -p.amount END),0)::int8 AS actual
         FROM ledger_balances b LEFT JOIN ledger_postings p ON p.account_id = b.account_id
        GROUP BY b.account_id, b.net_debit
       HAVING b.net_debit <> COALESCE(SUM(CASE WHEN p.direction='debit' THEN p.amount ELSE -p.amount END),0)`);
    }
};
exports.LedgerService = LedgerService;
exports.LedgerService = LedgerService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [db_service_1.DbService])
], LedgerService);
//# sourceMappingURL=ledger.service.js.map