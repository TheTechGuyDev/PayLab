/**
 * Demo mode: the same screens as the real dashboard, fed with sample data shaped
 * exactly like API responses. Used when someone clicks "Explore the demo".
 */
import * as M from './mock-merchant';
import * as A from './mock-admin';
import type { Customer, Me, Page, Payment, PaymentLink, Payout, Refund, Settlement, Summary, VirtualAccount } from './types';

const page = <T,>(data: T[]): Page<T> => ({ data, has_more: false, next_cursor: null });

const payStatus = (s: M.TxStatus): Payment['status'] =>
  s === 'successful' ? 'succeeded' : s === 'review' ? 'requires_review' : s;

const channel = (c: M.Channel): Payment['channel'] => (c === 'Card' ? 'card' : c === 'Virtual account' ? 'virtual_account' : 'bank_transfer');

export const demoPayments: Payment[] = M.transactions.map((t) => ({
  id: t.id,
  reference: t.reference,
  amount: t.amount,
  amount_received: t.status === 'pending' || t.status === 'failed' ? null : t.amount,
  status: payStatus(t.status),
  channel: t.status === 'pending' ? null : channel(t.channel),
  email: t.customer.email,
  customer: null,
  fee: t.fee,
  refunded_amount: t.status === 'refunded' ? t.amount : 0,
  checkout_url: '',
  bank_transfer: null,
  metadata: { customer_name: t.customer.name, sender_bank: t.senderBank },
  failure_reason: t.status === 'failed' ? 'transfer_failed' : null,
  created_at: t.createdAt,
  paid_at: t.status === 'pending' || t.status === 'failed' ? null : t.createdAt,
}));

const demoPayouts: Payout[] = M.payouts.map((p) => ({
  id: p.id,
  reference: p.reference,
  purpose: 'transfer',
  amount: p.amount,
  fee: p.fee,
  status: p.status === 'successful' ? 'succeeded' : p.status,
  recipient: { bank_code: '058', account_number: p.account, account_name: p.beneficiary.toUpperCase() },
  narration: p.narration,
  failure_reason: p.status === 'failed' ? 'bank_declined' : p.status === 'reversed' ? 'returned_by_bank' : null,
  created_at: p.createdAt,
  completed_at: p.status === 'processing' ? null : p.createdAt,
}));

const demoCustomers: Customer[] = M.customers.map((c) => ({ id: c.id, email: c.email, name: c.name, phone: c.phone, created_at: c.createdAt, total_paid: c.totalSpent, payments: c.payments }));

const demoAccounts: VirtualAccount[] = M.virtualAccounts.map((v) => ({
  id: v.id, type: v.type, account_number: v.accountNumber, account_name: v.accountName, bank_name: v.bank, reference: null, total_received: v.received, status: v.status, created_at: v.createdAt,
}));

const demoRefunds: Refund[] = M.refunds.map((r) => ({ id: r.id, payment: r.transactionRef, amount: r.amount, reason: r.reason, status: r.status, created_at: r.createdAt }));

const demoSettlements: Settlement[] = M.settlements.map((s) => ({ id: s.id, amount: s.net, payments: s.transactions, status: s.status === 'settled' ? 'paid' : 'settled_to_balance', created_at: s.date, paid_at: s.status === 'settled' ? s.date : null }));

const demoLinks: PaymentLink[] = M.paymentLinks.map((l) => ({ id: l.id, slug: l.slug, name: l.name, description: null, amount: l.amount, active: l.active, payments: l.payments, collected: l.collected, created_at: l.createdAt }));

export const demoMe: Me = {
  user: { id: 'usr_demo', email: M.business.email, first_name: 'Temidayo', last_name: 'Hassan', role: 'owner', two_factor_enabled: true },
  business: { id: 'biz_demo', name: M.business.name, industry: 'ecommerce', status: 'active', kyc_tier: 3, live_enabled: false },
};

const summary: Summary = {
  balances: { currency: 'NGN', available: M.balances.available, pending: M.balances.pending, reserved: 0 },
  collected_today: M.balances.collectedToday,
  payments_today: M.balances.paymentsToday,
  success_rate: M.balances.successRate,
  last_7_days: M.weekly.map((d) => ({ day: d.day, amount: d.amount })),
  settlement_account: { bank_code: '035', account_number: M.business.settlementAccount, account_name: 'ADE STORES LTD' },
};

/** Answer a dashboard GET in demo mode. */
export function demoGet(path: string): unknown {
  const clean = path.replace(/^\/dashboard\/data\/(test|live)/, '').split('?')[0];
  const live = path.includes('/data/live');
  if (live && clean !== '/summary') return page([]);
  switch (clean) {
    case '/summary':
      return live ? { ...summary, balances: { currency: 'NGN', available: 0, pending: 0, reserved: 0 }, collected_today: 0, payments_today: 0, success_rate: null, last_7_days: summary.last_7_days.map((d) => ({ ...d, amount: 0 })) } : summary;
    case '/payments':
      return page(demoPayments);
    case '/customers':
      return page(demoCustomers);
    case '/virtual-accounts':
      return page(demoAccounts);
    case '/payouts':
      return page(demoPayouts);
    case '/refunds':
      return page(demoRefunds);
    case '/settlements':
      return page(demoSettlements);
    case '/payment-links':
      return page(demoLinks);
    case '/team':
      return page(M.team.map((t) => ({ id: t.id, first_name: t.name.split(' ')[0], last_name: t.name.split(' ')[1], email: t.email, role: t.role.toLowerCase(), two_factor_enabled: t.twoFactor, created_at: t.lastActive })));
  }
  switch (path) {
    case '/dashboard/me':
      return demoMe;
    case '/dashboard/keys':
      return page([
        { id: 'k1', mode: 'test', kind: 'public', display: 'pk_test_7f3a...c3d1', ip_allowlist: [], last_used_at: null, created_at: '2026-12-01T10:00:00Z' },
        { id: 'k2', mode: 'test', kind: 'secret', display: 'sk_test_51b8...9f45', ip_allowlist: [], last_used_at: '2026-12-06T19:20:00Z', created_at: '2026-12-01T10:00:00Z' },
      ]);
    case '/dashboard/webhooks':
      return page(M.webhookEndpoints.map((w) => ({ id: w.id, mode: 'test', url: w.url, events: w.events, active: true, created_at: '2026-12-01T10:00:00Z' })));
    case '/dashboard/webhooks/deliveries/test':
      return page(M.webhookDeliveries.map((d) => ({ id: d.id, event: d.event, event_id: d.id, status: d.httpStatus === 200 ? 'delivered' : 'pending', http_status: d.httpStatus, attempts: d.attempts, last_error: d.httpStatus === 200 ? null : `HTTP ${d.httpStatus}`, created_at: d.createdAt })));
    case '/dashboard/logs/test':
      return page(M.apiLogs.map((l) => ({ id: l.id, method: l.method, path: l.path, status: l.status, duration_ms: l.ms, created_at: l.at })));
  }
  return page([]);
}

/** Admin console sample data, shaped like the admin API. */
export function demoAdmin(path: string): unknown {
  const clean = path.split('?')[0];
  switch (clean) {
    case '/admin/me':
      return { userId: 'usr_demo', role: 'super_admin', name: 'Temidayo Hassan' };
    case '/admin/overview':
      return {
        mode: 'test', processed_today: A.platform.processedToday, payments_today: A.platform.transactionsToday, fees_today: A.platform.feeRevenueToday,
        success_rate: A.platform.successRate, fee_revenue_total: 63_900_000, bank_settlement_balance: 2_731_000_000, merchants: 214,
        active_merchants: A.platform.activeMerchants, pending_kyc: A.platform.pendingKyc, open_reviews: 2, payouts_processing: 3, webhooks_retrying: 48, webhooks_failed: 0,
        hourly: A.hourly.map((h) => ({ hour: h.hour, amount: h.amount })).concat([{ hour: 21, amount: 0 }, { hour: 22, amount: 0 }, { hour: 23, amount: 0 }]),
      };
    case '/admin/merchants':
      return page(A.merchants.map((m) => ({ id: m.id, name: m.name, industry: m.industry, status: m.status, kyc_tier: m.tier, created_at: m.joinedAt, owner: m.owner, volume_30d: m.volume30d, payments_30d: m.transactions30d })));
    case '/admin/transactions':
      return page(A.allTransactions.map((t) => ({ ...demoPayments[0], id: t.id, reference: t.reference, amount: t.amount, amount_received: t.status === 'successful' ? t.amount : null, fee: t.fee, status: t.status === 'successful' ? 'succeeded' : t.status, channel: 'bank_transfer', created_at: t.createdAt, merchant: t.merchant })));
    case '/admin/payouts':
      return page(A.allPayouts.map((p) => ({ ...demoPayouts[0], id: p.id, reference: p.reference, amount: p.amount, status: p.status === 'successful' ? 'succeeded' : p.status === 'held' ? 'processing' : p.status, recipient: { bank_code: '058', account_number: '0123456789', account_name: p.beneficiary.toUpperCase() }, created_at: p.createdAt, merchant: p.merchant })));
    case '/admin/reviews':
      return page(demoPayments.slice(0, 2).map((p) => ({ ...p, status: 'requires_review', amount_received: p.amount - 50_000, failure_reason: 'amount_mismatch', merchant: 'Ade Stores Ltd' })));
    case '/admin/ledger':
      return {
        balanced: true, mismatches: [],
        accounts: A.ledgerAccounts.map((a, i) => ({ id: `la_${i}`, kind: a.name, normal_side: a.kind === 'Asset' ? 'debit' : 'credit', business_id: null, business: null, balance: a.balance })),
        journal: A.journal.map((j) => ({ id: j.id, event_type: j.event, source_id: j.source, memo: null, created_at: j.at, lines: [{ kind: j.debit, direction: 'debit', amount: j.amount }, { kind: j.credit, direction: 'credit', amount: j.amount }] })),
      };
    case '/admin/webhooks':
      return page(A.webhookHealth.map((w, i) => ({ id: `we_${i}`, url: w.endpoint, mode: 'test', active: true, merchant: w.merchant, sent_24h: w.delivered24h, first_try_24h: Math.round((w.delivered24h * w.firstTryRate) / 100), retrying: w.retrying, last_error: w.lastError })));
    case '/admin/audit':
      return { chain_intact: true, data: A.auditLog.map((a, i) => ({ id: String(i), actor_type: 'staff', actor_id: null, actor_name: a.actor, action: a.action, target: a.target, ip: a.ip, created_at: a.at })) };
    case '/admin/staff':
      return page(A.staff.map((s, i) => ({ id: `s${i}`, first_name: s.name.split(' ')[0], last_name: s.name.split(' ').slice(1).join(' '), email: s.email, staff_role: s.role.toLowerCase().replace(' ', '_'), totp_enabled: s.twoFactor })));
  }
  return page([]);
}
