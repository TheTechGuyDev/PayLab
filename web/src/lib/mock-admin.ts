import { BANKS, FIRST_NAMES, LAST_NAMES, minutesAgo, seeded } from './seed';

/**
 * Sample data for the PayLab internal admin console.
 * Sample data for demo mode and the admin screens that need a bank partner first.
 */

const r = seeded(4242);

export type MerchantStatus = 'active' | 'pending_kyc' | 'restricted' | 'suspended';
export type Industry =
  | 'E-commerce' | 'SaaS' | 'Marketplace' | 'Fintech' | 'Education' | 'Logistics' | 'Ride-hailing' | 'Events' | 'NGO';

export interface Merchant {
  id: string;
  name: string;
  industry: Industry;
  status: MerchantStatus;
  tier: 1 | 2 | 3;
  volume30d: number;
  transactions30d: number;
  successRate: number;
  joinedAt: string;
  owner: string;
}

const names: [string, Industry][] = [
  ['Ade Stores Ltd', 'E-commerce'], ['NOVA Finance', 'Fintech'], ['GoRide Mobility', 'Ride-hailing'],
  ['Vast School Cloud', 'Education'], ['Kemi\'s Kitchen', 'E-commerce'], ['Northgate Logistics Ltd', 'Logistics'],
  ['Tunde Gadgets', 'E-commerce'], ['ShopMarket NG', 'Marketplace'], ['Ledgerly HQ', 'SaaS'],
  ['EventHall Tickets', 'Events'], ['Hope for Kids Foundation', 'NGO'], ['Bukka Express', 'Marketplace'],
  ['Payroll Plus', 'SaaS'], ['Lagos Prep Academy', 'Education'], ['Kanu Autos', 'E-commerce'],
  ['Swift Dispatch', 'Logistics'], ['Afro Beauty Hub', 'E-commerce'], ['Coinvault Africa', 'Fintech'],
  ['StayNaija Rentals', 'Marketplace'], ['Ijebu Farm Fresh', 'E-commerce'],
];

export const merchants: Merchant[] = names.map(([name, industry], i) => {
  const status: MerchantStatus =
    i === 4 || i === 6 || i === 5 ? 'pending_kyc' : i === 17 ? 'restricted' : i === 19 ? 'suspended' : 'active';
  const vol = status === 'pending_kyc' ? 0 : r.int(5, 900) * 10_000_000;
  return {
    id: `mch_${(1_000_000 + i * 7727).toString(36)}`,
    name,
    industry,
    status,
    tier: status === 'pending_kyc' ? 1 : (r.pick([2, 3, 3]) as 2 | 3),
    volume30d: vol,
    transactions30d: vol ? r.int(80, 9_000) : 0,
    successRate: vol ? 94 + r.next() * 5.5 : 0,
    joinedAt: minutesAgo(r.int(1_000, 200_000)),
    owner: `${r.pick(FIRST_NAMES)} ${r.pick(LAST_NAMES)}`,
  };
});

export const platform = {
  processedToday: 4_860_000_000,
  transactionsToday: 3_912,
  feeRevenueToday: 39_240_000,
  partnerCostToday: 22_050_000,
  activeMerchants: 214,
  pendingKyc: 9,
  openAlerts: 6,
  highAlerts: 2,
  successRate: 97.1,
};

export const hourly = [
  12, 8, 5, 4, 3, 6, 14, 28, 46, 61, 72, 80, 84, 79, 75, 77, 83, 90, 96, 88, 70,
].map((v, h) => ({ hour: h, amount: v * 3_500_000 }));

export interface KycCase {
  id: string;
  business: string;
  type: 'Sole proprietor' | 'Limited company' | 'NGO';
  documents: string[];
  submittedAt: string;
  checks: { bvn: boolean; cac: boolean; id: boolean; address: boolean; sanctions: boolean };
  risk: 'low' | 'medium' | 'high';
}

export const kycQueue: KycCase[] = [
  { id: 'kyc_1', business: 'Kemi\'s Kitchen', type: 'Sole proprietor', documents: ['BVN', 'CAC BN certificate', 'Driver\'s licence'], submittedAt: minutesAgo(120), checks: { bvn: true, cac: true, id: true, address: false, sanctions: true }, risk: 'low' },
  { id: 'kyc_2', business: 'Northgate Logistics Ltd', type: 'Limited company', documents: ['CAC certificate', 'Memart', 'Directors\' BVN', 'Utility bill'], submittedAt: minutesAgo(300), checks: { bvn: true, cac: true, id: true, address: true, sanctions: true }, risk: 'low' },
  { id: 'kyc_3', business: 'Tunde Gadgets', type: 'Sole proprietor', documents: ['BVN', 'NIN slip', 'Utility bill'], submittedAt: minutesAgo(1_500), checks: { bvn: true, cac: false, id: true, address: true, sanctions: true }, risk: 'medium' },
  { id: 'kyc_4', business: 'Quick Cash Loans', type: 'Limited company', documents: ['CAC certificate', 'Directors\' BVN'], submittedAt: minutesAgo(2_200), checks: { bvn: true, cac: true, id: false, address: false, sanctions: false }, risk: 'high' },
  { id: 'kyc_5', business: 'Helping Hands Initiative', type: 'NGO', documents: ['CAC IT certificate', 'Trustees\' IDs', 'Board resolution'], submittedAt: minutesAgo(3_100), checks: { bvn: true, cac: true, id: true, address: true, sanctions: true }, risk: 'low' },
];

export interface RiskAlert {
  id: string;
  severity: 'high' | 'medium' | 'low';
  rule: string;
  merchant: string;
  detail: string;
  action: string;
  createdAt: string;
  status: 'open' | 'investigating' | 'closed';
}

export const riskAlerts: RiskAlert[] = [
  { id: 'rk_1', severity: 'high', rule: 'Payout velocity', merchant: 'Coinvault Africa', detail: '38 payouts to new beneficiaries in 20 minutes.', action: 'Payouts paused automatically', createdAt: minutesAgo(25), status: 'open' },
  { id: 'rk_2', severity: 'high', rule: 'Sanctions name match', merchant: 'ShopMarket NG', detail: 'Beneficiary name is a close match to a watch-list entry.', action: 'Payout held for compliance', createdAt: minutesAgo(70), status: 'investigating' },
  { id: 'rk_3', severity: 'medium', rule: 'Amount spike', merchant: 'Ijebu Farm Fresh', detail: 'Collections 9x the 30-day average on a tier 1 account.', action: 'Settlement delayed 24 hours', createdAt: minutesAgo(140), status: 'open' },
  { id: 'rk_4', severity: 'medium', rule: 'Sender name mismatch', merchant: 'StayNaija Rentals', detail: '14 transfers where sender name differs from customer name.', action: 'Flagged for review', createdAt: minutesAgo(400), status: 'open' },
  { id: 'rk_5', severity: 'low', rule: 'New device login', merchant: 'Ledgerly HQ', detail: 'Owner signed in from a new device in a new city.', action: 'Email confirmation sent', createdAt: minutesAgo(800), status: 'closed' },
  { id: 'rk_6', severity: 'low', rule: 'Many failed payments', merchant: 'Kanu Autos', detail: '21 failed transfers from one customer in an hour.', action: 'Customer blocked for 1 hour', createdAt: minutesAgo(1_200), status: 'open' },
];

export const allTransactions = Array.from({ length: 40 }, (_, i) => {
  const m = merchants[r.int(0, merchants.length - 1)];
  const status = r.pick(['successful', 'successful', 'successful', 'successful', 'pending', 'failed'] as const);
  const amount = r.int(5, 2_000) * 10_000;
  return {
    id: `txn_a${i}`,
    reference: `PL-${880_120 - i}`,
    merchant: m.name,
    channel: r.pick(['Bank transfer', 'Virtual account', 'Payment link'] as const),
    amount,
    fee: status === 'failed' ? 0 : Math.min(Math.round(amount * 0.01), 100_000),
    partner: r.pick(['Partner Bank A', 'Partner Bank A', 'Partner Bank B'] as const),
    status,
    createdAt: minutesAgo(i * 9 + r.int(0, 8)),
  };
});

export const allPayouts = Array.from({ length: 24 }, (_, i) => {
  const m = merchants[r.int(0, 15)];
  const status = i === 1 ? 'held' : i === 4 ? 'failed' : i === 0 ? 'processing' : 'successful';
  return {
    id: `po_a${i}`,
    reference: `PO-${77_400 - i}`,
    merchant: m.name,
    beneficiary: `${r.pick(FIRST_NAMES)} ${r.pick(LAST_NAMES)}`,
    bank: r.pick(BANKS).name,
    amount: r.int(5, 900) * 100_000,
    status: status as 'held' | 'failed' | 'processing' | 'successful',
    createdAt: minutesAgo(i * 23 + r.int(0, 20)),
  };
});

export const reconRuns = Array.from({ length: 8 }, (_, i) => {
  const matched = r.int(3_400, 4_200);
  const unmatched = i === 0 ? 4 : i === 3 ? 1 : 0;
  return {
    id: `rc_${i + 1}`,
    date: minutesAgo((i + 1) * 1_440),
    partner: 'Partner Bank A',
    matched,
    unmatched,
    difference: i === 3 ? 1_250_000 : 0,
    status: unmatched ? ('needs_review' as const) : ('balanced' as const),
  };
});

export const unmatchedItems = [
  { id: 'um_1', source: 'Bank statement', reference: 'NIP 000014261206...8831', amount: 1_500_000, note: 'Credit to expired dynamic account' },
  { id: 'um_2', source: 'Bank statement', reference: 'NIP 000014261206...2210', amount: 4_550_000, note: 'Amount differs from expected (₦45,000)' },
  { id: 'um_3', source: 'PayLab ledger', reference: 'PO-77391', amount: 2_000_000, note: 'Payout marked successful, not on statement yet' },
  { id: 'um_4', source: 'Bank statement', reference: 'NIP 000014261206...5174', amount: 300_000, note: 'Unknown virtual account number' },
];

export const ledgerAccounts = [
  { code: '1000', name: 'Bank settlement (Partner Bank A)', kind: 'Asset', balance: 2_418_600_000 },
  { code: '1010', name: 'Bank settlement (Partner Bank B)', kind: 'Asset', balance: 312_400_000 },
  { code: '1100', name: 'Payout clearing', kind: 'Asset', balance: 18_000_000 },
  { code: '2000', name: 'Merchant balances: pending', kind: 'Liability', balance: 1_064_200_000 },
  { code: '2010', name: 'Merchant balances: available', kind: 'Liability', balance: 1_522_900_000 },
  { code: '2020', name: 'Merchant reserves', kind: 'Liability', balance: 98_000_000 },
  { code: '4000', name: 'Fee revenue', kind: 'Revenue', balance: 63_900_000 },
];

export const journal = [
  { id: 'je_9012', event: 'payment.succeeded', source: 'ADS-20931', debit: '1000 Bank settlement', credit: '2000 Merchant pending / 4000 Fee revenue', amount: 4_500_000, at: minutesAgo(3) },
  { id: 'je_9011', event: 'payout.created', source: 'PO-48211', debit: '2010 Merchant available', credit: '1100 Payout clearing', amount: 2_000_000, at: minutesAgo(5) },
  { id: 'je_9010', event: 'settlement.run', source: 'ST-2026-12-05', debit: '2000 Merchant pending', credit: '2010 Merchant available', amount: 412_000_000, at: minutesAgo(140) },
  { id: 'je_9009', event: 'refund.processed', source: 'RF-118', debit: '2010 Merchant available', credit: '1000 Bank settlement', amount: 1_250_000, at: minutesAgo(200) },
  { id: 'je_9008', event: 'payout.succeeded', source: 'PO-48207', debit: '1100 Payout clearing', credit: '1000 Bank settlement', amount: 8_500_000, at: minutesAgo(260) },
];

export const partners = [
  { id: 'bp_a', name: 'Partner Bank A', services: ['Virtual accounts', 'NIP payouts', 'Name enquiry'], status: 'healthy' as const, latencyMs: 412, successRate: 99.4, share: 82, mode: 'Simulated' },
  { id: 'bp_b', name: 'Partner Bank B', services: ['NIP payouts (failover)'], status: 'degraded' as const, latencyMs: 1_900, successRate: 96.8, share: 18, mode: 'Simulated' },
  { id: 'bp_kyc', name: 'KYC provider', services: ['BVN', 'NIN', 'CAC lookup'], status: 'healthy' as const, latencyMs: 640, successRate: 99.9, share: 100, mode: 'Simulated' },
];

export const webhookHealth = merchants.slice(0, 10).map((m, i) => ({
  merchant: m.name,
  endpoint: `https://${m.name.toLowerCase().replace(/[^a-z0-9]+/g, '')}.example/webhooks/paylab`,
  delivered24h: r.int(40, 3_000),
  firstTryRate: i === 7 ? 71.4 : 97 + r.next() * 3,
  retrying: i === 7 ? 48 : r.int(0, 4),
  lastError: i === 7 ? 'HTTP 503 Service Unavailable' : i === 2 ? 'Timeout after 10s' : null,
}));

export const pricingPlans = [
  { name: 'Standard', transfer: '1.0%, capped at ₦1,000 (virtual accounts: 1%, capped at ₦250)', card: '1.5%, capped at ₦2,000 (Phase 4)', payouts: '₦10 / ₦20 / ₦40', monthly: '₦0', merchants: 188 },
  { name: 'Growth', transfer: '0.8%, capped at ₦800', card: '1.4%, capped at ₦2,000 (Phase 4)', payouts: '₦10 / ₦20 / ₦40', monthly: '₦15,000', merchants: 23 },
  { name: 'Enterprise', transfer: 'Custom', card: 'Custom', payouts: 'Custom', monthly: 'Custom', merchants: 3 },
];

export const staff = [
  { name: 'Temidayo Hassan', email: 'temidayo@paylab.example', role: 'Super admin', twoFactor: true, lastActive: minutesAgo(1) },
  { name: 'Compliance Officer', email: 'compliance@paylab.example', role: 'Compliance', twoFactor: true, lastActive: minutesAgo(90) },
  { name: 'Ops Analyst', email: 'ops@paylab.example', role: 'Operations', twoFactor: true, lastActive: minutesAgo(400) },
  { name: 'Support Lead', email: 'support@paylab.example', role: 'Support', twoFactor: false, lastActive: minutesAgo(2_000) },
];

export const staffRoles = [
  { name: 'Super admin', can: 'Everything, including pricing, staff and bank partner settings' },
  { name: 'Compliance', can: 'KYC decisions, risk alerts, holds, suspicious transaction reports' },
  { name: 'Operations', can: 'Reconciliation, payouts, settlements, webhook replays' },
  { name: 'Support', can: 'Read merchants and transactions; no money actions' },
];

export const auditLog = [
  { id: 'al_1', actor: 'Temidayo Hassan', action: 'Approved KYC', target: 'Ledgerly HQ', ip: '102.89.xx.14', at: minutesAgo(12) },
  { id: 'al_2', actor: 'System (risk engine)', action: 'Paused payouts', target: 'Coinvault Africa', ip: 'internal', at: minutesAgo(25) },
  { id: 'al_3', actor: 'Compliance Officer', action: 'Held payout PO-77399', target: 'ShopMarket NG', ip: '105.112.xx.3', at: minutesAgo(68) },
  { id: 'al_4', actor: 'Ops Analyst', action: 'Replayed 12 webhooks', target: 'Bukka Express', ip: '197.210.xx.77', at: minutesAgo(150) },
  { id: 'al_5', actor: 'Temidayo Hassan', action: 'Changed Growth plan transfer fee', target: 'Pricing', ip: '102.89.xx.14', at: minutesAgo(1_600) },
  { id: 'al_6', actor: 'System (settlement)', action: 'Ran settlement batch', target: '214 merchants', ip: 'internal', at: minutesAgo(1_580) },
  { id: 'al_7', actor: 'Support Lead', action: 'Viewed merchant profile', target: 'GoRide Mobility', ip: '41.58.xx.201', at: minutesAgo(2_100) },
];
