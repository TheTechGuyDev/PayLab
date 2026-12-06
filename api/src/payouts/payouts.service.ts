import { Inject, Injectable, Logger } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { DbService } from '../db/db.service';
import { LedgerService, type PostingLine } from '../ledger/ledger.service';
import { EventsService, type EventType } from '../events/events.service';
import { SimulatorBank } from '../bank/bank.adapter';
import { newId } from '../common/ids';
import { ApiError, errors } from '../common/errors';
import { payoutFee } from '../common/fees';
import * as S from '../common/serialize';
import type { ApiContext, Mode } from '../common/context';
import type { BulkPayoutDto, CreatePayoutDto, CreateRefundDto, CreateSubaccountDto } from './payouts.dto';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

const norm = (s: string) => s.toUpperCase().replace(/[^A-Z]/g, '');

/** Refunds in test mode go back to the simulated sender's account. */
const REFUND_BANK = { code: '999', account: '0000000001', name: 'Test Customer' };

@Injectable()
export class PayoutsService {
  private readonly log = new Logger('Payouts');

  constructor(
    private readonly db: DbService,
    private readonly ledger: LedgerService,
    private readonly events: EventsService,
    @Inject(SimulatorBank) private readonly bank: SimulatorBank,
  ) {}

  resolveAccount(bankCode: string, accountNumber: string) {
    return this.bank.nameEnquiry(bankCode, accountNumber).then((r) => ({ account_name: r.accountName, account_number: accountNumber, bank_code: bankCode }));
  }

  /* ------------------------------------------------------------------ */
  /* Payouts                                                            */
  /* ------------------------------------------------------------------ */

  async createPayout(api: ApiContext, dto: CreatePayoutDto, batchId?: string) {
    const existing = await this.db.one('SELECT * FROM payouts WHERE business_id = $1 AND mode = $2 AND reference = $3', [api.businessId, api.mode, dto.reference]);
    if (existing) {
      // The reference is the payout's idempotency key: the same request returns the same payout.
      if (Number(existing.amount) === dto.amount && existing.account_number === dto.account_number && existing.bank_code === dto.bank_code) return S.payout(existing);
      throw errors.conflict('duplicate_reference', `A different payout already uses reference ${dto.reference}.`);
    }
    const { accountName } = await this.bank.nameEnquiry(dto.bank_code, dto.account_number);
    if (dto.account_name && norm(dto.account_name) !== norm(accountName)) {
      throw errors.unprocessable('name_mismatch', `The bank says this account belongs to ${accountName}.`, 'account_name');
    }
    const fee = payoutFee(dto.amount);
    const payout = await this.db.tx(async (c) => {
      const p = await this.insertPayout(c, api.businessId, api.mode, { ...dto, accountName, fee, purpose: 'transfer', batchId });
      await this.ledger.post(
        {
          mode: api.mode,
          eventType: 'payout.created',
          sourceId: p.id,
          lines: [
            { account: { businessId: api.businessId, kind: 'merchant_available' }, direction: 'debit', amount: dto.amount + fee },
            { account: { businessId: null, kind: 'payout_clearing' }, direction: 'credit', amount: dto.amount },
            { account: { businessId: null, kind: 'fee_revenue' }, direction: 'credit', amount: fee },
          ],
        },
        c,
      );
      return p;
    });
    return this.checkNow(payout);
  }

  private async insertPayout(
    c: PoolClient,
    businessId: string,
    mode: Mode,
    p: { reference: string; amount: number; fee: number; bank_code: string; account_number: string; accountName: string; narration?: string; purpose: string; batchId?: string },
  ) {
    const r = await c.query(
      `INSERT INTO payouts (id, business_id, mode, reference, batch_id, purpose, amount, fee, bank_code, account_number, account_name, narration, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'processing') RETURNING *`,
      [newId('po'), businessId, mode, p.reference, p.batchId ?? null, p.purpose, p.amount, p.fee, p.bank_code, p.account_number, p.accountName, p.narration ?? null],
    );
    return r.rows[0];
  }

  /** Ask the bank right away; most transfers complete in seconds. */
  private async checkNow(p: Row) {
    const status = this.bank.transferStatus({ amount: Number(p.amount), accountNumber: p.account_number, sentAt: new Date(p.created_at) });
    if (status === 'succeeded' || status === 'failed') return (await this.finalize(p.id, status)) ?? S.payout(p);
    return S.payout(p);
  }

  async bulk(api: ApiContext, dto: BulkPayoutDto) {
    const refs = new Set(dto.payouts.map((p) => p.reference));
    if (refs.size !== dto.payouts.length) throw errors.invalid('duplicate_reference', 'Each payout in a batch needs its own reference.', 'payouts');
    const total = dto.payouts.reduce((s, p) => s + p.amount, 0);
    const batchId = newId('pob');
    const inserted = await this.db.one(
      `INSERT INTO payout_batches (id, business_id, mode, reference, count, total) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING RETURNING id`,
      [batchId, api.businessId, api.mode, dto.reference, dto.payouts.length, total],
    );
    if (!inserted) throw errors.conflict('duplicate_reference', `A batch with reference ${dto.reference} already exists.`);
    const items = [];
    for (const item of dto.payouts) {
      try {
        const p = await this.createPayout(api, item, batchId);
        items.push({ reference: item.reference, payout: p.id, status: p.status, error: null });
      } catch (err) {
        if (!(err instanceof ApiError)) throw err;
        items.push({ reference: item.reference, payout: null, status: 'rejected', error: { code: err.code, message: err.message } });
      }
    }
    return { id: batchId, object: 'payout_batch', reference: dto.reference, count: dto.payouts.length, total, accepted: items.filter((i) => i.payout).length, items };
  }

  async getPayout(api: ApiContext, id: string) {
    const p = await this.db.one('SELECT * FROM payouts WHERE id = $1 AND business_id = $2 AND mode = $3', [id, api.businessId, api.mode]);
    if (!p) throw errors.notFound('payout_not_found', 'No payout with this ID.');
    return S.payout(p);
  }

  async listPayouts(api: ApiContext, limit = 20, cursor?: string, status?: string) {
    const rows = await this.db.query(
      `SELECT * FROM payouts WHERE business_id = $1 AND mode = $2 AND ($3::text IS NULL OR id < $3) AND ($4::text IS NULL OR status = $4) ORDER BY id DESC LIMIT $5`,
      [api.businessId, api.mode, cursor ?? null, status ?? null, limit + 1],
    );
    return S.page(rows.map(S.payout), limit);
  }

  /**
   * Record the bank's final answer for a payout and move the money in the ledger.
   * Safe to call more than once: only the first call for each outcome does anything.
   */
  async finalize(payoutId: string, outcome: 'succeeded' | 'failed' | 'reversed') {
    return this.db.tx(async (c) => {
      const p = (await c.query('SELECT * FROM payouts WHERE id = $1 FOR UPDATE', [payoutId])).rows[0];
      if (!p) return null;
      const amount = Number(p.amount);
      const fee = Number(p.fee);
      const merchant = (kind: 'merchant_available') => ({ businessId: p.business_id as string, kind });
      const refundBack: PostingLine[] = [
        ...(fee ? [{ account: { businessId: null, kind: 'fee_revenue' as const }, direction: 'debit' as const, amount: fee }] : []),
        { account: merchant('merchant_available'), direction: 'credit', amount: amount + fee },
      ];

      if (outcome === 'succeeded' && p.status === 'processing') {
        await this.ledger.post({ mode: p.mode, eventType: 'payout.succeeded', sourceId: p.id, lines: [
          { account: { businessId: null, kind: 'payout_clearing' }, direction: 'debit', amount },
          { account: { businessId: null, kind: 'bank_settlement' }, direction: 'credit', amount },
        ] }, c);
      } else if (outcome === 'failed' && p.status === 'processing') {
        await this.ledger.post({ mode: p.mode, eventType: 'payout.failed', sourceId: p.id, lines: [
          { account: { businessId: null, kind: 'payout_clearing' }, direction: 'debit', amount },
          ...refundBack,
        ] }, c);
      } else if (outcome === 'reversed' && p.status === 'succeeded') {
        await this.ledger.post({ mode: p.mode, eventType: 'payout.reversed', sourceId: p.id, lines: [
          { account: { businessId: null, kind: 'bank_settlement' }, direction: 'debit', amount },
          ...refundBack,
        ] }, c);
      } else {
        return S.payout(p); // nothing to do
      }

      const reason = outcome === 'failed' ? 'bank_declined' : outcome === 'reversed' ? 'returned_by_bank' : null;
      const done = (await c.query(`UPDATE payouts SET status = $2, failure_reason = $3, completed_at = now() WHERE id = $1 RETURNING *`, [p.id, outcome, reason])).rows[0];
      const body = S.payout(done);

      if (p.purpose === 'refund') await this.afterRefundPayout(c, p, outcome);
      else if (p.purpose === 'settlement') await this.afterSettlementPayout(c, p, outcome);
      if (p.purpose !== 'refund') await this.events.emit(p.business_id, p.mode, `payout.${outcome}` as EventType, body, c);
      return body;
    });
  }

  async completeSimulated(api: ApiContext, id: string, outcome: 'succeeded' | 'failed' | 'reversed') {
    if (api.mode !== 'test') throw errors.notFound('route_not_found', 'Sandbox endpoints only exist in test mode.');
    const p = await this.getPayout(api, id);
    if (outcome === 'reversed' && p.status === 'processing') await this.finalize(id, 'succeeded');
    return (await this.finalize(id, outcome)) ?? p;
  }

  /** Worker: ask the simulated bank about every payout still in flight, and catch reversals. */
  async sweep(now = new Date()) {
    const open = await this.db.query('SELECT * FROM payouts WHERE status = $1 AND mode = $2 LIMIT 200', ['processing', 'test']);
    for (const p of open) {
      const s = this.bank.transferStatus({ amount: Number(p.amount), accountNumber: p.account_number, sentAt: new Date(p.created_at), now });
      if (s !== 'processing') await this.finalize(p.id, s === 'reversed' ? 'succeeded' : s);
    }
    const recent = await this.db.query(
      `SELECT * FROM payouts WHERE status = 'succeeded' AND mode = 'test' AND account_number = '0000000008' AND completed_at > $1::timestamptz - interval '1 day'`,
      [now.toISOString()],
    );
    for (const p of recent) {
      if (this.bank.transferStatus({ amount: Number(p.amount), accountNumber: p.account_number, sentAt: new Date(p.created_at), now }) === 'reversed') await this.finalize(p.id, 'reversed');
    }
    return { checked: open.length };
  }

  /* ------------------------------------------------------------------ */
  /* Refunds                                                            */
  /* ------------------------------------------------------------------ */

  async createRefund(api: ApiContext, dto: CreateRefundDto) {
    const result = await this.db.tx(async (c) => {
      const p = (
        await c.query('SELECT * FROM payments WHERE (id = $1 OR reference = $1) AND business_id = $2 AND mode = $3 FOR UPDATE', [dto.payment, api.businessId, api.mode])
      ).rows[0];
      if (!p) throw errors.notFound('payment_not_found', 'No payment with this ID or reference.');
      if (!['succeeded', 'partially_refunded'].includes(p.status)) throw errors.unprocessable('not_refundable', `Only succeeded payments can be refunded. This one is ${p.status}.`, 'payment');
      const refundable = Number(p.amount_received) - Number(p.refunded_amount);
      const amount = dto.amount ?? refundable;
      if (amount > refundable) throw errors.unprocessable('amount_too_large', `You can refund at most ${refundable} kobo on this payment.`, 'amount');

      // Take the money from pending first (not yet settled), then from available.
      const bal = await this.ledger.balances(api.businessId, api.mode);
      const fromPending = Math.min(Math.max(bal.pending, 0), amount);
      const fromAvailable = amount - fromPending;

      const po = await this.insertPayout(c, api.businessId, api.mode, {
        reference: `refund_${p.id}_${Number(p.refunded_amount) + amount}`,
        amount, fee: 0, bank_code: REFUND_BANK.code, account_number: REFUND_BANK.account, accountName: REFUND_BANK.name,
        narration: `Refund ${p.reference}`.slice(0, 60), purpose: 'refund',
      });
      await this.ledger.post(
        {
          mode: api.mode,
          eventType: 'refund.created',
          sourceId: po.id,
          lines: [
            ...(fromPending ? [{ account: { businessId: api.businessId, kind: 'merchant_pending' as const }, direction: 'debit' as const, amount: fromPending }] : []),
            ...(fromAvailable ? [{ account: { businessId: api.businessId, kind: 'merchant_available' as const }, direction: 'debit' as const, amount: fromAvailable }] : []),
            { account: { businessId: null, kind: 'payout_clearing' }, direction: 'credit', amount },
          ],
        },
        c,
      );
      const refunded = Number(p.refunded_amount) + amount;
      await c.query(`UPDATE payments SET refunded_amount = $2, status = $3, updated_at = now() WHERE id = $1`, [
        p.id, refunded, refunded >= Number(p.amount_received) ? 'refunded' : 'partially_refunded',
      ]);
      const r = (
        await c.query(`INSERT INTO refunds (id, business_id, mode, payment_id, payout_id, amount, reason, status) VALUES ($1,$2,$3,$4,$5,$6,$7,'pending') RETURNING *`, [
          newId('rf'), api.businessId, api.mode, p.id, po.id, amount, dto.reason ?? null,
        ])
      ).rows[0];
      return { refund: r, payout: po };
    });
    await this.checkNow(result.payout);
    return S.refund((await this.db.one('SELECT * FROM refunds WHERE id = $1', [result.refund.id]))!);
  }

  private async afterRefundPayout(c: PoolClient, payout: Row, outcome: string) {
    const r = (await c.query('SELECT * FROM refunds WHERE payout_id = $1 FOR UPDATE', [payout.id])).rows[0];
    if (!r) return;
    if (outcome === 'succeeded') {
      const done = (await c.query(`UPDATE refunds SET status = 'processed', processed_at = now() WHERE id = $1 RETURNING *`, [r.id])).rows[0];
      await this.events.emit(r.business_id, r.mode, 'refund.processed', S.refund(done), c);
    } else if (outcome === 'failed') {
      const done = (await c.query(`UPDATE refunds SET status = 'failed' WHERE id = $1 RETURNING *`, [r.id])).rows[0];
      await c.query(
        `UPDATE payments SET refunded_amount = refunded_amount - $2,
                status = CASE WHEN refunded_amount - $2 = 0 THEN 'succeeded' ELSE 'partially_refunded' END WHERE id = $1`,
        [r.payment_id, r.amount],
      );
      await this.events.emit(r.business_id, r.mode, 'refund.failed', S.refund(done), c);
    }
  }

  async getRefund(api: ApiContext, id: string) {
    const r = await this.db.one('SELECT * FROM refunds WHERE id = $1 AND business_id = $2 AND mode = $3', [id, api.businessId, api.mode]);
    if (!r) throw errors.notFound('refund_not_found', 'No refund with this ID.');
    return S.refund(r);
  }

  async listRefunds(api: ApiContext, limit = 20, cursor?: string) {
    const rows = await this.db.query(
      `SELECT * FROM refunds WHERE business_id = $1 AND mode = $2 AND ($3::text IS NULL OR id < $3) ORDER BY id DESC LIMIT $4`,
      [api.businessId, api.mode, cursor ?? null, limit + 1],
    );
    return S.page(rows.map(S.refund), limit);
  }

  /* ------------------------------------------------------------------ */
  /* Subaccounts                                                        */
  /* ------------------------------------------------------------------ */

  async createSubaccount(api: ApiContext, dto: CreateSubaccountDto) {
    const { accountName } = await this.bank.nameEnquiry(dto.bank_code, dto.account_number);
    const s = await this.db.one(
      `INSERT INTO subaccounts (id, business_id, mode, business_name, bank_code, account_number, account_name) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [newId('sub'), api.businessId, api.mode, dto.business_name, dto.bank_code, dto.account_number, accountName],
    );
    return S.subaccount(s!);
  }

  async listSubaccounts(api: ApiContext) {
    const rows = await this.db.query('SELECT * FROM subaccounts WHERE business_id = $1 AND mode = $2 ORDER BY id DESC', [api.businessId, api.mode]);
    return { data: rows.map(S.subaccount), has_more: false, next_cursor: null };
  }

  /* ------------------------------------------------------------------ */
  /* Settlements                                                        */
  /* ------------------------------------------------------------------ */

  /**
   * Move each merchant's pending balance to available, pay marketplace splits,
   * then send the rest to the merchant's settlement bank account if one is set.
   */
  async runSettlements(mode: Mode, onlyBusinessId?: string) {
    const businesses = await this.db.query<{ business_id: string }>(
      `SELECT DISTINCT business_id FROM payments WHERE mode = $1 AND settlement_id IS NULL AND paid_at IS NOT NULL AND ($2::text IS NULL OR business_id = $2)`,
      [mode, onlyBusinessId ?? null],
    );
    const results = [];
    for (const { business_id } of businesses) {
      try {
        results.push(await this.settleBusiness(business_id, mode));
      } catch (err) {
        this.log.error(`settlement failed for ${business_id}: ${err instanceof Error ? err.message : err}`);
      }
    }
    return { data: results };
  }

  private async settleBusiness(businessId: string, mode: Mode) {
    const settled = await this.db.tx(async (c) => {
      await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`settle:${businessId}:${mode}`]);
      const payments = (
        await c.query(
          `SELECT * FROM payments WHERE business_id = $1 AND mode = $2 AND settlement_id IS NULL AND paid_at IS NOT NULL FOR UPDATE`,
          [businessId, mode],
        )
      ).rows;
      const bal = await this.ledger.balances(businessId, mode);
      const amount = Math.max(bal.pending, 0);
      const id = newId('stl');
      await c.query(`INSERT INTO settlements (id, business_id, mode, amount, payments, status) VALUES ($1,$2,$3,$4,$5,'settled_to_balance')`, [id, businessId, mode, amount, payments.length]);
      if (amount > 0) {
        await this.ledger.post({ mode, eventType: 'settlement.released', sourceId: id, lines: [
          { account: { businessId, kind: 'merchant_pending' }, direction: 'debit', amount },
          { account: { businessId, kind: 'merchant_available' }, direction: 'credit', amount },
        ] }, c);
      }
      await c.query('UPDATE payments SET settlement_id = $2 WHERE id = ANY($1)', [payments.map((p) => p.id), id]);
      return { id, payments };
    });

    // Marketplace splits: pay each subaccount its share from the merchant's available balance.
    const api: ApiContext = { businessId, mode, keyId: 'system' };
    for (const p of settled.payments) {
      if (!p.split || ['refunded'].includes(p.status)) continue;
      for (const [i, s] of (p.split as { subaccount: string; amount: number }[]).entries()) {
        const sub = await this.db.one('SELECT * FROM subaccounts WHERE id = $1', [s.subaccount]);
        if (!sub) continue;
        const feeShare = p.fee_bearer === 'subaccount' ? Math.round((Number(p.fee) * s.amount) / Number(p.amount)) : 0;
        const amount = s.amount - feeShare;
        if (amount < 100) continue;
        await this.createPayout(api, { amount, bank_code: sub.bank_code, account_number: sub.account_number, reference: `split_${p.id}_${i}`, narration: `Split ${p.reference}`.slice(0, 60) }).catch((err) =>
          this.log.warn(`split payout for ${p.id} failed: ${err.message}`),
        );
      }
    }

    // Send what's left to the merchant's bank, free of charge.
    const biz = await this.db.one('SELECT * FROM businesses WHERE id = $1', [businessId]);
    const available = (await this.ledger.balances(businessId, mode)).available;
    if (biz?.settlement_account_number && available > 0) {
      const payout = await this.db.tx(async (c) => {
        const po = await this.insertPayout(c, businessId, mode, {
          reference: `settle_${settled.id}`, amount: available, fee: 0, bank_code: biz.settlement_bank_code, account_number: biz.settlement_account_number,
          accountName: biz.settlement_account_name ?? 'SETTLEMENT ACCOUNT', narration: 'PayLab settlement', purpose: 'settlement',
        });
        await this.ledger.post({ mode, eventType: 'payout.created', sourceId: po.id, lines: [
          { account: { businessId, kind: 'merchant_available' }, direction: 'debit', amount: available },
          { account: { businessId: null, kind: 'payout_clearing' }, direction: 'credit', amount: available },
        ] }, c);
        await c.query(`UPDATE settlements SET status = 'paying', payout_id = $2, amount = $3 WHERE id = $1`, [settled.id, po.id, available]);
        return po;
      });
      await this.checkNow(payout);
    } else {
      const s = await this.db.one('SELECT * FROM settlements WHERE id = $1', [settled.id]);
      await this.events.emit(businessId, mode, 'settlement.paid', { ...S.settlement(s!), destination: 'balance' });
    }
    return S.settlement((await this.db.one('SELECT * FROM settlements WHERE id = $1', [settled.id]))!);
  }

  private async afterSettlementPayout(c: PoolClient, payout: Row, outcome: string) {
    const s = (await c.query('SELECT * FROM settlements WHERE payout_id = $1 FOR UPDATE', [payout.id])).rows[0];
    if (!s) return;
    if (outcome === 'succeeded') {
      const done = (await c.query(`UPDATE settlements SET status = 'paid', paid_at = now() WHERE id = $1 RETURNING *`, [s.id])).rows[0];
      await this.events.emit(s.business_id, s.mode, 'settlement.paid', { ...S.settlement(done), destination: 'bank_account' }, c);
    } else {
      await c.query(`UPDATE settlements SET status = 'failed' WHERE id = $1`, [s.id]);
    }
  }

  async listSettlements(api: ApiContext, limit = 20, cursor?: string) {
    const rows = await this.db.query(
      `SELECT * FROM settlements WHERE business_id = $1 AND mode = $2 AND ($3::text IS NULL OR id < $3) ORDER BY id DESC LIMIT $4`,
      [api.businessId, api.mode, cursor ?? null, limit + 1],
    );
    return S.page(rows.map(S.settlement), limit);
  }
}
