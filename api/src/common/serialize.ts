/** Turn database rows into the public API objects documented at /docs. */

const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null);
const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

export const webUrl = () => (process.env.WEB_URL ?? 'https://thetechguydev.github.io/PayLab').replace(/\/$/, '');

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

export function payment(p: Row, va?: Row | null) {
  return {
    id: p.id,
    object: 'payment',
    reference: p.reference,
    amount: num(p.amount),
    amount_received: num(p.amount_received),
    currency: p.currency,
    status: p.status,
    channel: p.channel,
    email: p.email,
    customer: p.customer_id,
    fee: num(p.fee),
    refunded_amount: num(p.refunded_amount),
    split: p.split,
    fee_bearer: p.fee_bearer,
    checkout_url: `${webUrl()}/checkout/?payment=${p.id}`,
    bank_transfer: va
      ? { account_number: va.account_number, account_name: va.account_name, bank_name: va.bank_name, expires_at: iso(va.expires_at) }
      : null,
    callback_url: p.callback_url,
    metadata: p.metadata,
    failure_reason: p.failure_reason,
    mode: p.mode,
    created_at: iso(p.created_at),
    expires_at: iso(p.expires_at),
    paid_at: iso(p.paid_at),
  };
}

export function virtualAccount(v: Row) {
  return {
    id: v.id,
    object: 'virtual_account',
    type: v.type,
    account_number: v.account_number,
    account_name: v.account_name,
    bank_name: v.bank_name,
    customer: v.customer_id,
    payment: v.payment_id,
    reference: v.reference,
    expected_amount: num(v.expected_amount),
    total_received: num(v.total_received),
    metadata: v.metadata,
    status: v.status,
    mode: v.mode,
    expires_at: iso(v.expires_at),
    created_at: iso(v.created_at),
  };
}

export function credit(c: Row) {
  return {
    id: c.id,
    object: 'credit',
    amount: num(c.amount),
    sender_name: c.sender_name,
    sender_bank: c.sender_bank,
    session_id: c.session_id,
    payment: c.payment_id,
    received_at: iso(c.received_at),
  };
}

export function payout(p: Row) {
  return {
    id: p.id,
    object: 'payout',
    reference: p.reference,
    purpose: p.purpose,
    batch: p.batch_id,
    amount: num(p.amount),
    fee: num(p.fee),
    status: p.status,
    recipient: { bank_code: p.bank_code, account_number: p.account_number, account_name: p.account_name },
    narration: p.narration,
    failure_reason: p.failure_reason,
    mode: p.mode,
    created_at: iso(p.created_at),
    completed_at: iso(p.completed_at),
  };
}

export function refund(r: Row) {
  return {
    id: r.id,
    object: 'refund',
    payment: r.payment_id,
    amount: num(r.amount),
    reason: r.reason,
    status: r.status,
    mode: r.mode,
    created_at: iso(r.created_at),
    processed_at: iso(r.processed_at),
  };
}

export function customer(c: Row) {
  return { id: c.id, object: 'customer', email: c.email, name: c.name, phone: c.phone, mode: c.mode, created_at: iso(c.created_at) };
}

export function subaccount(s: Row) {
  return {
    id: s.id,
    object: 'subaccount',
    business_name: s.business_name,
    bank_code: s.bank_code,
    account_number: s.account_number,
    account_name: s.account_name,
    status: s.status,
    mode: s.mode,
    created_at: iso(s.created_at),
  };
}

export function settlement(s: Row) {
  return {
    id: s.id,
    object: 'settlement',
    amount: num(s.amount),
    payments: s.payments,
    payout: s.payout_id,
    status: s.status,
    mode: s.mode,
    created_at: iso(s.created_at),
    paid_at: iso(s.paid_at),
  };
}

/** Cursor pagination over time-sortable IDs, newest first. */
export function page<T extends { id: string }>(rows: T[], limit: number) {
  const has_more = rows.length > limit;
  const data = rows.slice(0, limit);
  return { data, has_more, next_cursor: has_more ? data[data.length - 1].id : null };
}
