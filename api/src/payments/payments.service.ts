import { Inject, Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { randomBytes } from 'node:crypto';
import { DbService, type Queryable } from '../db/db.service';
import { LedgerService } from '../ledger/ledger.service';
import { EventsService } from '../events/events.service';
import { SimulatorBank } from '../bank/bank.adapter';
import { newId } from '../common/ids';
import { errors } from '../common/errors';
import { cardFee, transferFee, virtualAccountFee } from '../common/fees';
import * as S from '../common/serialize';
import type { ApiContext, Mode } from '../common/context';
import type { CreateCustomerDto, CreatePaymentDto, CreateVirtualAccountDto } from './payments.dto';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

const OPEN = ['pending', 'processing'];

@Injectable()
export class PaymentsService {
  constructor(
    private readonly db: DbService,
    private readonly ledger: LedgerService,
    private readonly events: EventsService,
    @Inject(SimulatorBank) private readonly bank: SimulatorBank,
  ) {}

  /* ------------------------------------------------------------------ */
  /* Customers                                                          */
  /* ------------------------------------------------------------------ */

  async upsertCustomer(businessId: string, mode: Mode, input: { email: string; name?: string; phone?: string }, client?: Queryable) {
    const row = await this.db.one(
      `INSERT INTO customers (id, business_id, mode, email, name, phone) VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (business_id, mode, lower(email)) DO UPDATE
         SET name = COALESCE(EXCLUDED.name, customers.name), phone = COALESCE(EXCLUDED.phone, customers.phone)
       RETURNING *`,
      [newId('cus'), businessId, mode, input.email.trim().toLowerCase(), input.name ?? null, input.phone ?? null],
      client,
    );
    return row!;
  }

  async createCustomer(api: ApiContext, dto: CreateCustomerDto) {
    return S.customer(await this.upsertCustomer(api.businessId, api.mode, dto));
  }

  async getCustomer(api: ApiContext, id: string) {
    const c = await this.db.one('SELECT * FROM customers WHERE id = $1 AND business_id = $2 AND mode = $3', [id, api.businessId, api.mode]);
    if (!c) throw errors.notFound('customer_not_found', 'No customer with this ID.');
    const totals = await this.db.one<{ total: string; count: string }>(
      `SELECT COALESCE(SUM(amount_received),0) AS total, COUNT(*) AS count FROM payments WHERE customer_id = $1 AND paid_at IS NOT NULL`,
      [id],
    );
    return { ...S.customer(c), total_paid: Number(totals?.total ?? 0), payments: Number(totals?.count ?? 0) };
  }

  async listCustomers(api: ApiContext, limit = 20, cursor?: string) {
    const rows = await this.db.query(
      `SELECT * FROM customers WHERE business_id = $1 AND mode = $2 AND ($3::text IS NULL OR id < $3) ORDER BY id DESC LIMIT $4`,
      [api.businessId, api.mode, cursor ?? null, limit + 1],
    );
    return S.page(rows.map(S.customer), limit);
  }

  /* ------------------------------------------------------------------ */
  /* Payments                                                           */
  /* ------------------------------------------------------------------ */

  private async businessName(businessId: string, client?: Queryable) {
    return (await this.db.one<{ name: string }>('SELECT name FROM businesses WHERE id = $1', [businessId], client))!.name;
  }

  private async newAccountNumber(client: Queryable) {
    for (let i = 0; i < 5; i++) {
      const n = this.bank.newAccountNumber();
      if (!(await this.db.one('SELECT 1 FROM virtual_accounts WHERE account_number = $1', [n], client))) return n;
    }
    throw new Error('could not allocate an account number');
  }

  async createPayment(api: ApiContext, dto: CreatePaymentDto) {
    if (dto.callback_url) this.assertUrl(dto.callback_url, api.mode);
    if (dto.metadata && Object.keys(dto.metadata).length > 20) throw errors.invalid('too_much_metadata', 'metadata can have at most 20 keys.', 'metadata');
    const reference = dto.reference ?? `pl_${randomBytes(8).toString('hex')}`;
    const expiresIn = dto.expires_in ?? 1800;

    if (dto.split?.length) {
      const total = dto.split.reduce((s, x) => s + x.amount, 0);
      if (total >= dto.amount) throw errors.invalid('split_too_large', 'Split amounts must add up to less than the payment amount.', 'split');
      const ids = dto.split.map((s) => s.subaccount);
      const found = await this.db.query('SELECT id FROM subaccounts WHERE id = ANY($1) AND business_id = $2 AND mode = $3 AND status = $4', [ids, api.businessId, api.mode, 'active']);
      if (found.length !== new Set(ids).size) throw errors.invalid('subaccount_not_found', 'One or more subaccounts in split do not exist.', 'split');
    }

    return this.db.tx(async (c) => {
      const dup = await this.db.one('SELECT 1 FROM payments WHERE business_id = $1 AND mode = $2 AND reference = $3', [api.businessId, api.mode, reference], c);
      if (dup) throw errors.conflict('duplicate_reference', `A payment with reference ${reference} already exists. Use a new reference or GET /v1/payments/verify/${reference}.`);
      const cust = await this.upsertCustomer(api.businessId, api.mode, { email: dto.email }, c);
      const p = await this.db.one(
        `INSERT INTO payments (id, business_id, mode, reference, amount, email, customer_id, status, split, fee_bearer, callback_url, metadata, expires_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'pending',$8,$9,$10,$11, now() + ($12 || ' seconds')::interval) RETURNING *`,
        [newId('pay'), api.businessId, api.mode, reference, dto.amount, dto.email.toLowerCase(), cust.id, dto.split ? JSON.stringify(dto.split) : null,
          dto.fee_bearer ?? 'platform', dto.callback_url ?? null, JSON.stringify(dto.metadata ?? {}), String(expiresIn)],
        c,
      );
      const va = await this.db.one(
        `INSERT INTO virtual_accounts (id, business_id, mode, type, account_number, account_name, bank_name, customer_id, payment_id, expected_amount, expires_at)
         VALUES ($1,$2,$3,'dynamic',$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
        [newId('va'), api.businessId, api.mode, await this.newAccountNumber(c), `PayLab/${await this.businessName(api.businessId, c)}`, this.bank.bankName, cust.id, p!.id, dto.amount, p!.expires_at],
        c,
      );
      return S.payment(p!, va);
    });
  }

  private assertUrl(url: string, mode: Mode) {
    let u: URL;
    try {
      u = new URL(url);
    } catch {
      throw errors.invalid('invalid_url', 'callback_url is not a valid URL.', 'callback_url');
    }
    if (u.protocol !== 'https:' && !(mode === 'test' && u.protocol === 'http:')) throw errors.invalid('https_required', 'callback_url must use https.', 'callback_url');
  }

  private async withVa(p: Row | null) {
    if (!p) throw errors.notFound('payment_not_found', 'No payment found.');
    const va = await this.db.one(`SELECT * FROM virtual_accounts WHERE payment_id = $1 AND type = 'dynamic' ORDER BY created_at LIMIT 1`, [p.id]);
    return S.payment(p, va);
  }

  getPayment(api: ApiContext, id: string) {
    return this.db.one('SELECT * FROM payments WHERE id = $1 AND business_id = $2 AND mode = $3', [id, api.businessId, api.mode]).then((p) => this.withVa(p));
  }

  verify(api: ApiContext, reference: string) {
    return this.db.one('SELECT * FROM payments WHERE reference = $1 AND business_id = $2 AND mode = $3', [reference, api.businessId, api.mode]).then((p) => this.withVa(p));
  }

  async listPayments(api: ApiContext, limit = 20, cursor?: string, status?: string) {
    const rows = await this.db.query(
      `SELECT * FROM payments WHERE business_id = $1 AND mode = $2 AND ($3::text IS NULL OR id < $3) AND ($4::text IS NULL OR status = $4)
        ORDER BY id DESC LIMIT $5`,
      [api.businessId, api.mode, cursor ?? null, status ?? null, limit + 1],
    );
    return S.page(rows.map((p) => S.payment(p)), limit);
  }

  /** Mark a payment succeeded and post it to the ledger. Runs inside the caller's transaction. */
  private async succeed(c: PoolClient, p: Row, amount: number, channel: 'bank_transfer' | 'virtual_account' | 'card', event: boolean) {
    const fee = channel === 'card' ? cardFee(amount) : channel === 'virtual_account' ? virtualAccountFee(amount) : transferFee(amount);
    await this.ledger.post(
      {
        mode: p.mode,
        eventType: 'payment.succeeded',
        sourceId: p.id,
        memo: `${channel} ${p.reference}`,
        lines: [
          { account: { businessId: null, kind: 'bank_settlement' }, direction: 'debit', amount },
          { account: { businessId: p.business_id, kind: 'merchant_pending' }, direction: 'credit', amount: amount - fee },
          ...(fee ? [{ account: { businessId: null, kind: 'fee_revenue' as const }, direction: 'credit' as const, amount: fee }] : []),
        ],
      },
      c,
    );
    const done = await c.query(
      `UPDATE payments SET status = 'succeeded', amount_received = $2, channel = $3, fee = $4, paid_at = now(), updated_at = now(), processing_since = NULL
        WHERE id = $1 RETURNING *`,
      [p.id, amount, channel, fee],
    );
    const va = await this.db.one(`SELECT * FROM virtual_accounts WHERE payment_id = $1 AND type = 'dynamic'`, [p.id], c);
    if (va) await c.query(`UPDATE virtual_accounts SET status = 'expired' WHERE id = $1`, [va.id]);
    const body = S.payment(done.rows[0], va ? { ...va, status: 'expired' } : null);
    if (event) await this.events.emit(p.business_id, p.mode, 'payment.succeeded', body, c);
    return body;
  }

  /**
   * A bank transfer arrived in one of our virtual accounts. This is the single
   * entry point for money coming in: the simulator calls it now, the partner
   * bank's credit webhook will call it in live mode.
   */
  async receiveCredit(
    input: { accountNumber: string; amount: number; sessionId: string; senderName?: string; senderBank?: string },
    expectMode?: Mode,
    expectBusinessId?: string,
  ) {
    return this.db.tx(async (c) => {
      const va = await this.db.one('SELECT * FROM virtual_accounts WHERE account_number = $1 FOR UPDATE', [input.accountNumber], c);
      if (!va || (expectMode && va.mode !== expectMode) || (expectBusinessId && va.business_id !== expectBusinessId)) throw errors.notFound('account_not_found', 'No virtual account with this number.');
      const creditId = newId('crd');
      const ins = await c.query(
        `INSERT INTO inbound_credits (id, virtual_account_id, session_id, amount, sender_name, sender_bank) VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (session_id) DO NOTHING RETURNING *`,
        [creditId, va.id, input.sessionId, input.amount, input.senderName ?? null, input.senderBank ?? null],
      );
      if (!ins.rowCount) return { duplicate: true, credit: null, payment: null };
      await c.query('UPDATE virtual_accounts SET total_received = total_received + $2 WHERE id = $1', [va.id, input.amount]);

      let payment: unknown = null;
      if (va.type === 'dynamic') {
        const p = (await c.query('SELECT * FROM payments WHERE id = $1 FOR UPDATE', [va.payment_id])).rows[0];
        const onTime = OPEN.includes(p.status) && va.status === 'active' && (!va.expires_at || new Date(va.expires_at) > new Date());
        if (onTime && input.amount === Number(p.amount)) {
          payment = await this.succeed(c, p, input.amount, 'bank_transfer', true);
        } else {
          payment = await this.holdForReview(c, p, input.amount, creditId, onTime ? 'amount_mismatch' : 'late_or_duplicate_payment');
        }
      } else {
        const p = (
          await c.query(
            `INSERT INTO payments (id, business_id, mode, reference, amount, email, customer_id, status, metadata)
             SELECT $1, $2, $3, $4, $5, cu.email, cu.id, 'processing', $6 FROM customers cu WHERE cu.id = $7 RETURNING *`,
            [newId('pay'), va.business_id, va.mode, `vac_${creditId}`, input.amount, JSON.stringify({ virtual_account: va.id, virtual_account_reference: va.reference }), va.customer_id],
          )
        ).rows[0];
        payment = await this.succeed(c, p, input.amount, 'virtual_account', false);
      }
      await c.query('UPDATE inbound_credits SET payment_id = $2 WHERE id = $1', [creditId, (payment as { id: string }).id]);
      const creditBody = S.credit({ ...ins.rows[0], payment_id: (payment as { id: string }).id });
      if (va.type === 'static') {
        await this.events.emit(va.business_id, va.mode, 'virtual_account.credited', { virtual_account: S.virtualAccount({ ...va, total_received: Number(va.total_received) + input.amount }), credit: creditBody, payment }, c);
      }
      return { duplicate: false, credit: creditBody, payment };
    });
  }

  /** Money arrived but does not match: keep it in reserve until someone decides. */
  private async holdForReview(c: PoolClient, p: Row, amount: number, creditId: string, reason: string) {
    await this.ledger.post(
      {
        mode: p.mode,
        eventType: 'credit.held',
        sourceId: creditId,
        memo: `${reason} on ${p.reference}`,
        lines: [
          { account: { businessId: null, kind: 'bank_settlement' }, direction: 'debit', amount },
          { account: { businessId: p.business_id, kind: 'merchant_reserve' }, direction: 'credit', amount },
        ],
      },
      c,
    );
    const r = await c.query(
      `UPDATE payments SET status = CASE WHEN status IN ('succeeded','partially_refunded','refunded') THEN status ELSE 'requires_review' END,
              amount_received = COALESCE(amount_received, 0) + $2, failure_reason = $3, updated_at = now() WHERE id = $1 RETURNING *`,
      [p.id, amount, reason],
    );
    const body = S.payment(r.rows[0]);
    await this.events.emit(p.business_id, p.mode, 'payment.requires_review', { ...body, review_reason: reason, held_amount: amount }, c);
    return body;
  }

  /** Test mode: finish a payment the way a real customer would. */
  async completeSimulated(businessId: string, mode: Mode, paymentId: string, outcome: 'succeeded' | 'failed' | 'timeout', channel: 'bank_transfer' | 'card' = 'bank_transfer') {
    if (mode !== 'test') throw errors.notFound('route_not_found', 'Sandbox endpoints only exist in test mode.');
    const p = await this.db.one('SELECT * FROM payments WHERE id = $1 AND business_id = $2 AND mode = $3', [paymentId, businessId, mode]);
    if (!p) throw errors.notFound('payment_not_found', 'No payment found.');
    if (!OPEN.includes(p.status)) throw errors.conflict('payment_not_open', `This payment is already ${p.status}.`);

    const tail = Number(p.amount) % 100;
    const effective = outcome === 'succeeded' && tail === 1 ? 'failed' : outcome === 'succeeded' && (tail === 2 || tail === 3) ? 'timeout' : outcome;

    if (effective === 'failed') return this.fail(p.id, channel === 'card' ? 'card_declined' : 'transfer_failed');
    if (effective === 'timeout') {
      const r = await this.db.one(`UPDATE payments SET status = 'processing', channel = $2, processing_since = now(), updated_at = now() WHERE id = $1 RETURNING *`, [p.id, channel]);
      return this.withVa(r);
    }
    return this.settleSimulated(p.id, channel);
  }

  /** Deliver the simulated money for a payment (used by completeSimulated and the worker). */
  async settleSimulated(paymentId: string, channel: 'bank_transfer' | 'card') {
    const p = await this.db.one('SELECT * FROM payments WHERE id = $1', [paymentId]);
    if (!p || !OPEN.includes(p.status)) return null;
    if (channel === 'card') {
      return this.db.tx(async (c) => {
        const locked = (await c.query('SELECT * FROM payments WHERE id = $1 FOR UPDATE', [paymentId])).rows[0];
        if (!OPEN.includes(locked.status)) return S.payment(locked);
        return this.succeed(c, locked, Number(locked.amount), 'card', true);
      });
    }
    const va = await this.db.one(`SELECT account_number FROM virtual_accounts WHERE payment_id = $1 AND type = 'dynamic'`, [paymentId]);
    const res = await this.receiveCredit({ accountNumber: va!.account_number, amount: Number(p.amount), sessionId: `SIM${paymentId}`, senderName: 'Test Customer', senderBank: 'PayLab Test Bank' });
    return res.payment;
  }

  async fail(paymentId: string, reason: string) {
    return this.db.tx(async (c) => {
      const p = (await c.query('SELECT * FROM payments WHERE id = $1 FOR UPDATE', [paymentId])).rows[0];
      if (!OPEN.includes(p.status)) return S.payment(p);
      const status = reason === 'expired' ? 'expired' : 'failed';
      const r = (await c.query(`UPDATE payments SET status = $2, failure_reason = $3, processing_since = NULL, updated_at = now() WHERE id = $1 RETURNING *`, [paymentId, status, reason])).rows[0];
      await c.query(`UPDATE virtual_accounts SET status = 'expired' WHERE payment_id = $1 AND type = 'dynamic'`, [paymentId]);
      const body = S.payment(r);
      await this.events.emit(p.business_id, p.mode, 'payment.failed', body, c);
      return body;
    });
  }

  /** Worker: resolve simulated bank timeouts and expire unpaid payments. */
  async sweep(now = new Date()) {
    const stuck = await this.db.query<{ id: string; channel: 'bank_transfer' | 'card' }>(
      `SELECT id, COALESCE(channel, 'bank_transfer') AS channel FROM payments WHERE status = 'processing' AND mode = 'test' AND processing_since < $1::timestamptz - interval '60 seconds' LIMIT 100`,
      [now.toISOString()],
    );
    for (const p of stuck) await this.settleSimulated(p.id, p.channel);
    const expired = await this.db.query<{ id: string }>(`SELECT id FROM payments WHERE status = 'pending' AND expires_at < $1 LIMIT 200`, [now.toISOString()]);
    for (const p of expired) await this.fail(p.id, 'expired');
    return { resolved: stuck.length, expired: expired.length };
  }

  /* ------------------------------------------------------------------ */
  /* Virtual accounts                                                   */
  /* ------------------------------------------------------------------ */

  async createVirtualAccount(api: ApiContext, dto: CreateVirtualAccountDto) {
    if (dto.type === 'dynamic' && !dto.amount) throw errors.invalid('missing_param', 'Dynamic accounts need an amount.', 'amount');
    if (dto.type === 'static' && !dto.customer.bvn) throw errors.invalid('missing_param', 'Static accounts need the customer BVN (test BVN: 22222222222).', 'customer.bvn');

    if (dto.type === 'dynamic') {
      const pay = await this.createPayment(api, { amount: dto.amount!, email: dto.customer.email, reference: dto.reference, expires_in: dto.expires_in, metadata: dto.metadata });
      const va = await this.db.one(`SELECT * FROM virtual_accounts WHERE payment_id = $1`, [pay.id]);
      return S.virtualAccount(va!);
    }

    return this.db.tx(async (c) => {
      if (dto.reference) {
        const existing = await this.db.one(`SELECT * FROM virtual_accounts WHERE business_id = $1 AND mode = $2 AND reference = $3 AND type = 'static'`, [api.businessId, api.mode, dto.reference], c);
        if (existing) return S.virtualAccount(existing); // one static account per reference: safe to call again
      }
      const cust = await this.upsertCustomer(api.businessId, api.mode, { email: dto.customer.email, name: dto.customer.name, phone: dto.customer.phone }, c);
      const name = `PayLab/${await this.businessName(api.businessId, c)} - ${dto.customer.name}`.slice(0, 80);
      const va = await this.db.one(
        `INSERT INTO virtual_accounts (id, business_id, mode, type, account_number, account_name, bank_name, customer_id, reference, metadata)
         VALUES ($1,$2,$3,'static',$4,$5,$6,$7,$8,$9) RETURNING *`,
        [newId('va'), api.businessId, api.mode, await this.newAccountNumber(c), name, this.bank.bankName, cust.id, dto.reference ?? null, JSON.stringify(dto.metadata ?? {})],
        c,
      );
      return S.virtualAccount(va!);
    });
  }

  async getVirtualAccount(api: ApiContext, id: string) {
    const va = await this.db.one('SELECT * FROM virtual_accounts WHERE id = $1 AND business_id = $2 AND mode = $3', [id, api.businessId, api.mode]);
    if (!va) throw errors.notFound('virtual_account_not_found', 'No virtual account with this ID.');
    return S.virtualAccount(va);
  }

  async listVirtualAccounts(api: ApiContext, limit = 20, cursor?: string) {
    const rows = await this.db.query(
      `SELECT * FROM virtual_accounts WHERE business_id = $1 AND mode = $2 AND ($3::text IS NULL OR id < $3) ORDER BY id DESC LIMIT $4`,
      [api.businessId, api.mode, cursor ?? null, limit + 1],
    );
    return S.page(rows.map(S.virtualAccount), limit);
  }

  async listCredits(api: ApiContext, vaId: string, limit = 20, cursor?: string) {
    await this.getVirtualAccount(api, vaId);
    const rows = await this.db.query(
      `SELECT * FROM inbound_credits WHERE virtual_account_id = $1 AND ($2::text IS NULL OR id < $2) ORDER BY id DESC LIMIT $3`,
      [vaId, cursor ?? null, limit + 1],
    );
    return S.page(rows.map(S.credit), limit);
  }

  /* ------------------------------------------------------------------ */
  /* Public checkout (no API key: the payment ID is the secret)         */
  /* ------------------------------------------------------------------ */

  async businessOf(paymentId: string) {
    const p = await this.db.one<{ business_id: string }>('SELECT business_id FROM payments WHERE id = $1', [paymentId]);
    if (!p) throw errors.notFound('payment_not_found', 'This payment does not exist.');
    return p.business_id;
  }

  async checkoutView(paymentId: string) {
    if (!/^pay_[0-9A-Z]{20}$/.test(paymentId)) throw errors.notFound('payment_not_found', 'This payment does not exist.');
    const p = await this.db.one(
      `SELECT p.*, b.name AS business_name FROM payments p JOIN businesses b ON b.id = p.business_id WHERE p.id = $1`,
      [paymentId],
    );
    if (!p) throw errors.notFound('payment_not_found', 'This payment does not exist.');
    const va = await this.db.one(`SELECT * FROM virtual_accounts WHERE payment_id = $1 AND type = 'dynamic'`, [paymentId]);
    return {
      id: p.id,
      merchant: p.business_name,
      reference: p.reference,
      amount: Number(p.amount),
      currency: p.currency,
      email: p.email.replace(/^(.)[^@]*(@.*)$/, '$1***$2'), // masked: this endpoint needs no key
      status: p.status,
      mode: p.mode,
      callback_url: p.callback_url,
      expires_at: p.expires_at,
      bank_transfer: va ? { account_number: va.account_number, account_name: va.account_name, bank_name: va.bank_name } : null,
    };
  }
}
