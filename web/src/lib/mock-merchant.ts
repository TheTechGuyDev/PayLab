import { BANKS, FIRST_NAMES, LAST_NAMES, minutesAgo, seeded } from './seed';

/**
 * Sample data for the merchant dashboard.
 * Sample data for demo mode ("Explore the demo") and the static preview.
 */

export type TxStatus = 'successful' | 'pending' | 'failed' | 'refunded' | 'review';
export type Channel = 'Bank transfer' | 'Virtual account' | 'Payment link' | 'Card';

export interface Transaction {
  id: string;
  reference: string;
  customer: { name: string; email: string };
  channel: Channel;
  amount: number; // kobo
  fee: number; // kobo
  status: TxStatus;
  createdAt: string;
  senderBank?: string;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  payments: number;
  totalSpent: number;
  createdAt: string;
}

export type PayoutStatus = 'successful' | 'processing' | 'failed' | 'reversed';
export interface Payout {
  id: string;
  reference: string;
  beneficiary: string;
  bank: string;
  account: string;
  amount: number;
  fee: number;
  status: PayoutStatus;
  narration: string;
  createdAt: string;
}

export interface VirtualAccount {
  id: string;
  accountNumber: string;
  accountName: string;
  bank: string;
  type: 'static' | 'dynamic';
  customer: string;
  received: number;
  status: 'active' | 'expired' | 'closed';
  createdAt: string;
}

export interface PaymentLink {
  id: string;
  name: string;
  slug: string;
  amount: number | null; // null = customer enters amount
  payments: number;
  collected: number;
  active: boolean;
  createdAt: string;
}

export interface Refund {
  id: string;
  transactionRef: string;
  customer: string;
  amount: number;
  reason: string;
  status: 'processed' | 'pending' | 'failed';
  createdAt: string;
}

export interface Settlement {
  id: string;
  date: string;
  gross: number;
  fees: number;
  net: number;
  transactions: number;
  status: 'settled' | 'pending';
}

const r = seeded(20261206);

const channels: Channel[] = ['Bank transfer', 'Bank transfer', 'Virtual account', 'Virtual account', 'Payment link'];
const statuses: TxStatus[] = [
  'successful', 'successful', 'successful', 'successful', 'successful', 'successful', 'successful',
  'pending', 'failed', 'refunded',
];

function person() {
  const first = r.pick(FIRST_NAMES);
  const last = r.pick(LAST_NAMES);
  return { name: `${first} ${last}`, email: `${first}.${last}@example.com`.toLowerCase() };
}

/** PayLab fee for bank transfers in our proposed pricing: 1% capped at ₦1,000. */
export function transferFee(kobo: number) {
  return Math.min(Math.round(kobo * 0.01), 100_000);
}

const amounts = [350_000, 750_000, 1_250_000, 4_500_000, 820_000, 15_000_000, 375_000, 2_200_000, 6_800_000, 990_000];

export const transactions: Transaction[] = Array.from({ length: 64 }, (_, i) => {
  const p = person();
  const amount = r.pick(amounts) + r.int(0, 40) * 5_000;
  const status = i === 2 ? 'pending' : i === 4 ? 'failed' : r.pick(statuses);
  return {
    id: `txn_${(9_000_000 + i * 7919).toString(36)}`,
    reference: `ADS-${20931 - i}`,
    customer: p,
    channel: r.pick(channels),
    amount,
    fee: status === 'failed' ? 0 : transferFee(amount),
    status,
    createdAt: minutesAgo(i * 47 + r.int(0, 30)),
    senderBank: r.pick(BANKS).name,
  };
});

export const customers: Customer[] = Array.from({ length: 18 }, (_, i) => {
  const p = person();
  return {
    id: `cus_${(5_000_000 + i * 104729).toString(36)}`,
    name: p.name,
    email: p.email,
    phone: `+234 80${r.int(1, 9)} ${r.int(100, 999)} ${r.int(1000, 9999)}`,
    payments: r.int(1, 24),
    totalSpent: r.int(20, 900) * 10_000,
    createdAt: minutesAgo(r.int(2_000, 90_000)),
  };
});

export const payouts: Payout[] = Array.from({ length: 22 }, (_, i) => {
  const p = person();
  const bank = r.pick(BANKS);
  const amount = r.int(10, 500) * 100_000;
  const status: PayoutStatus = i === 0 ? 'processing' : i === 5 ? 'failed' : i === 9 ? 'reversed' : 'successful';
  return {
    id: `po_${(7_000_000 + i * 6007).toString(36)}`,
    reference: `PO-${48211 - i}`,
    beneficiary: p.name,
    bank: bank.name,
    account: `${r.int(10, 99)}${r.int(10_000_000, 99_999_999)}`,
    amount,
    fee: amount <= 500_000 ? 1_000 : amount <= 5_000_000 ? 2_000 : 4_000,
    status,
    narration: r.pick(['Vendor settlement', 'Supplier payment', 'Staff salary', 'Delivery partner', 'Refund to customer']),
    createdAt: minutesAgo(i * 190 + r.int(0, 60)),
  };
});

export const virtualAccounts: VirtualAccount[] = Array.from({ length: 14 }, (_, i) => {
  const p = person();
  const type = i % 3 === 0 ? 'dynamic' : 'static';
  return {
    id: `va_${(3_000_000 + i * 3571).toString(36)}`,
    accountNumber: `99${r.int(10_000_000, 99_999_999)}`,
    accountName: `PayLab/Ade Stores - ${p.name}`,
    bank: 'PayLab Test Bank',
    type,
    customer: p.name,
    received: r.int(0, 400) * 10_000,
    status: type === 'dynamic' && i > 6 ? 'expired' : 'active',
    createdAt: minutesAgo(r.int(60, 40_000)),
  };
});

export const paymentLinks: PaymentLink[] = [
  { id: 'pl_1', name: 'Ankara gown, made to order', slug: 'ankara-gown', amount: 4_500_000, payments: 31, collected: 139_500_000, active: true, createdAt: minutesAgo(30_000) },
  { id: 'pl_2', name: 'Delivery fee, Lagos mainland', slug: 'delivery-mainland', amount: 250_000, payments: 112, collected: 28_000_000, active: true, createdAt: minutesAgo(52_000) },
  { id: 'pl_3', name: 'Store deposit (any amount)', slug: 'store-deposit', amount: null, payments: 47, collected: 96_400_000, active: true, createdAt: minutesAgo(64_000) },
  { id: 'pl_4', name: 'Christmas hamper', slug: 'xmas-hamper', amount: 3_500_000, payments: 9, collected: 31_500_000, active: true, createdAt: minutesAgo(4_000) },
  { id: 'pl_5', name: 'Black Friday bundle', slug: 'black-friday', amount: 1_800_000, payments: 64, collected: 115_200_000, active: false, createdAt: minutesAgo(20_000) },
];

export const refunds: Refund[] = transactions
  .filter((t) => t.status === 'refunded')
  .slice(0, 6)
  .map((t, i) => ({
    id: `rf_${i + 1}`,
    transactionRef: t.reference,
    customer: t.customer.name,
    amount: i === 1 ? Math.round(t.amount / 2) : t.amount,
    reason: ['Item out of stock', 'Customer cancelled order', 'Duplicate payment', 'Wrong size delivered'][i % 4],
    status: i === 0 ? 'pending' : 'processed',
    createdAt: t.createdAt,
  }));

export const settlements: Settlement[] = Array.from({ length: 12 }, (_, i) => {
  const gross = r.int(400, 1_400) * 1_000_000;
  const fees = Math.round(gross * 0.0085);
  return {
    id: `st_${i + 1}`,
    date: minutesAgo(i * 1_440 + 120),
    gross,
    fees,
    net: gross - fees,
    transactions: r.int(40, 160),
    status: i === 0 ? 'pending' : 'settled',
  };
});

export const weekly = [
  { day: 'Sun', amount: 410_000_000 },
  { day: 'Mon', amount: 506_000_000 },
  { day: 'Tue', amount: 372_000_000 },
  { day: 'Wed', amount: 561_000_000 },
  { day: 'Thu', amount: 655_000_000 },
  { day: 'Fri', amount: 790_000_000 },
  { day: 'Sat', amount: 458_000_000 },
];

export const balances = {
  available: 84_231_000,
  pending: 43_690_000,
  collectedToday: 128_450_000,
  paymentsToday: 86,
  successRate: 97.4,
};

export const business = {
  name: 'Ade Stores Ltd',
  owner: 'Temidayo Hassan',
  email: 'owner@adestores.example',
  category: 'E-commerce',
  settlementBank: 'Wema Bank',
  settlementAccount: '0123454821',
  settlementSchedule: 'Same day',
  kycTier: 'Tier 3 (verified)',
};

export const apiKeys = {
  test: { public: 'pk_test_7f3a9c21d84e4b6fa0c3', secret: 'sk_test_51b8e0f7a2c94d3e8b6f1a7c0d2e9f45' },
  live: { public: 'pk_live_not_issued', secret: '' },
};

export const webhookEndpoints = [
  {
    id: 'we_1',
    url: 'https://adestores.example/api/paylab/webhook',
    events: ['payment.succeeded', 'payout.succeeded', 'payout.failed', 'refund.processed'],
    status: 'active' as const,
    successRate: 99.2,
  },
];

export const webhookDeliveries = transactions.slice(0, 10).map((t, i) => ({
  id: `evt_${i + 1}`,
  event: t.status === 'failed' ? 'payment.failed' : 'payment.succeeded',
  reference: t.reference,
  httpStatus: i === 3 ? 500 : 200,
  attempts: i === 3 ? 3 : 1,
  createdAt: t.createdAt,
}));

export const apiLogs = [
  { id: 'req_1', method: 'POST', path: '/v1/payments', status: 201, ms: 142, at: minutesAgo(2) },
  { id: 'req_2', method: 'GET', path: '/v1/payments/verify/ADS-20931', status: 200, ms: 38, at: minutesAgo(3) },
  { id: 'req_3', method: 'POST', path: '/v1/virtual-accounts', status: 201, ms: 211, at: minutesAgo(9) },
  { id: 'req_4', method: 'POST', path: '/v1/payouts', status: 422, ms: 55, at: minutesAgo(14) },
  { id: 'req_5', method: 'GET', path: '/v1/balance', status: 200, ms: 21, at: minutesAgo(20) },
  { id: 'req_6', method: 'POST', path: '/v1/refunds', status: 201, ms: 97, at: minutesAgo(31) },
  { id: 'req_7', method: 'POST', path: '/v1/payments', status: 401, ms: 12, at: minutesAgo(46) },
];

export const team = [
  { id: 'u1', name: 'Temidayo Hassan', email: 'owner@adestores.example', role: 'Owner', twoFactor: true, lastActive: minutesAgo(1) },
  { id: 'u2', name: 'Kemi Bakare', email: 'kemi@adestores.example', role: 'Finance', twoFactor: true, lastActive: minutesAgo(180) },
  { id: 'u3', name: 'Dayo Ogunleye', email: 'dayo@adestores.example', role: 'Developer', twoFactor: false, lastActive: minutesAgo(2_900) },
  { id: 'u4', name: 'Halima Suleiman', email: 'halima@adestores.example', role: 'Support', twoFactor: true, lastActive: minutesAgo(600) },
];

export const roles = [
  { name: 'Owner', can: 'Everything, including payouts, settlement account and team' },
  { name: 'Admin', can: 'Everything except changing the owner' },
  { name: 'Finance', can: 'View money, send payouts (with approval), refunds, statements' },
  { name: 'Developer', can: 'API keys, webhooks, logs; read-only on money' },
  { name: 'Support', can: 'View transactions and customers, start refunds for approval' },
];

export { BANKS };
