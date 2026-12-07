/** Objects returned by the PayLab API (see /docs). Amounts are kobo. */

export interface Payment {
  id: string;
  reference: string;
  amount: number;
  amount_received: number | null;
  status: 'pending' | 'processing' | 'succeeded' | 'failed' | 'expired' | 'requires_review' | 'partially_refunded' | 'refunded';
  channel: 'bank_transfer' | 'virtual_account' | 'card' | null;
  email: string;
  customer: string | null;
  fee: number;
  refunded_amount: number;
  checkout_url: string;
  bank_transfer: { account_number: string; account_name: string; bank_name: string; expires_at: string | null } | null;
  metadata: Record<string, unknown>;
  failure_reason: string | null;
  created_at: string;
  paid_at: string | null;
  merchant?: string;
}

export interface Customer {
  id: string;
  email: string;
  name: string | null;
  phone: string | null;
  created_at: string;
  total_paid?: number;
  payments?: number;
}

export interface VirtualAccount {
  id: string;
  type: 'static' | 'dynamic';
  account_number: string;
  account_name: string;
  bank_name: string;
  reference: string | null;
  total_received: number;
  status: 'active' | 'expired' | 'closed';
  created_at: string;
}

export interface Payout {
  id: string;
  reference: string;
  purpose: 'transfer' | 'refund' | 'settlement' | 'split';
  amount: number;
  fee: number;
  status: 'processing' | 'succeeded' | 'failed' | 'reversed';
  recipient: { bank_code: string; account_number: string; account_name: string };
  narration: string | null;
  failure_reason: string | null;
  created_at: string;
  completed_at: string | null;
  merchant?: string;
}

export interface Refund {
  id: string;
  payment: string;
  amount: number;
  reason: string | null;
  status: 'pending' | 'processed' | 'failed';
  created_at: string;
}

export interface Settlement {
  id: string;
  amount: number;
  payments: number;
  status: 'settled_to_balance' | 'paying' | 'paid' | 'failed';
  created_at: string;
  paid_at: string | null;
}

export interface PaymentLink {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  amount: number | null;
  active: boolean;
  payments: number;
  collected: number;
  created_at: string;
}

export interface Balances {
  currency: 'NGN';
  available: number;
  pending: number;
  reserved: number;
}

export interface Summary {
  balances: Balances;
  collected_today: number;
  payments_today: number;
  success_rate: number | null;
  last_7_days: { day: string; amount: number }[];
  settlement_account: { bank_code: string; account_number: string; account_name: string } | null;
}

export interface Me {
  user: { id: string; email: string; first_name: string; last_name: string; role: string; two_factor_enabled: boolean };
  business: { id: string; name: string; industry: string; status: string; kyc_tier: number; live_enabled: boolean };
}

export interface Page<T> {
  data: T[];
  has_more: boolean;
  next_cursor: string | null;
}
