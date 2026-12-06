'use client';

import Link from 'next/link';
import { useState } from 'react';
import { BarChart, Badge, DataTable, PageHeader, Section, StatCard, type Column } from '@/components/ui';
import { TestBanner } from '@/components/shell';
import { TransactionDrawer } from '@/components/transaction-drawer';
import { PaymentLinkModal, PayoutModal, VirtualAccountModal } from '@/components/merchant-modals';
import { balances, business, transactions, weekly, type Transaction } from '@/lib/mock-merchant';
import { maskAccount, naira, timeOnly } from '@/lib/format';

const columns: Column<Transaction>[] = [
  { key: 'ref', header: 'Reference', render: (t) => <span className="font-mono text-[13px]">{t.reference}</span> },
  { key: 'customer', header: 'Customer', render: (t) => t.customer.name },
  { key: 'channel', header: 'Channel', render: (t) => t.channel },
  { key: 'amount', header: 'Amount', render: (t) => naira(t.amount), align: 'right' },
  { key: 'status', header: 'Status', render: (t) => <Badge status={t.status} /> },
  { key: 'time', header: 'Time', render: (t) => <span className="text-ink-soft">{timeOnly(t.createdAt)}</span> },
];

export default function MerchantHome() {
  const [modal, setModal] = useState<'payout' | 'va' | 'link' | null>(null);
  const [tx, setTx] = useState<Transaction | null>(null);
  const weekTotal = weekly.reduce((s, d) => s + d.amount, 0);
  const best = weekly.reduce((bi, d, i, arr) => (d.amount > arr[bi].amount ? i : bi), 0);

  return (
    <>
      <PageHeader
        title={`Good evening, ${business.owner.split(' ')[0]}`}
        description={business.name}
        actions={
          <button type="button" className="btn-primary" onClick={() => setModal('link')}>
            Create payment link
          </button>
        }
      />
      <TestBanner />

      <section aria-label="Summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Collected today" value={naira(balances.collectedToday)} note={`${balances.paymentsToday} payments`} tone="good" />
        <StatCard label="Available balance" value={naira(balances.available)} note="Ready to pay out" />
        <StatCard label="Pending settlement" value={naira(balances.pending)} note="Settles today, 6:00 pm" />
        <StatCard label="Success rate" value={`${balances.successRate}%`} note="Last 7 days" />
      </section>

      <div className="flex flex-wrap gap-4">
        <div className="card min-w-0 flex-[2_1_520px] p-5">
          <div className="mb-5 flex items-baseline justify-between">
            <h2 className="text-base font-semibold">Collections, last 7 days</h2>
            <span className="text-[13px] text-ink-soft">{naira(weekTotal, { compact: true })} total</span>
          </div>
          <BarChart
            data={weekly.map((d) => ({ label: d.day, value: d.amount }))}
            highlight={best}
            label={`Daily collections for the last 7 days, highest on ${weekly[best].day}`}
            format={(v) => naira(v, { compact: true })}
          />
        </div>
        <div className="flex min-w-0 flex-[1_1_280px] flex-col gap-4">
          <div className="card flex flex-col gap-2.5 p-5">
            <h2 className="mb-1 text-base font-semibold">Quick actions</h2>
            <button type="button" className="btn-secondary justify-start" onClick={() => setModal('payout')}>
              Send a payout
            </button>
            <button type="button" className="btn-secondary justify-start" onClick={() => setModal('va')}>
              New virtual account
            </button>
            <Link href="/dashboard/refunds/" className="btn-secondary justify-start">
              Issue a refund
            </Link>
          </div>
          <div className="rounded-xl bg-side p-5 text-white">
            <p className="text-[13px] text-[#AAB4C2]">Settlement account</p>
            <p className="mt-1.5 text-base font-semibold">
              {business.settlementBank} {maskAccount(business.settlementAccount)}
            </p>
            <p className="mt-1.5 text-[13px] text-[#AAB4C2]">Same-day settlement is on</p>
          </div>
        </div>
      </div>

      <Section
        title="Recent transactions"
        flush
        action={
          <Link href="/dashboard/transactions/" className="text-sm font-medium text-brand hover:underline">
            View all
          </Link>
        }
      >
        <DataTable columns={columns} rows={transactions.slice(0, 6)} onRowClick={setTx} />
      </Section>

      <PayoutModal open={modal === 'payout'} onClose={() => setModal(null)} />
      <VirtualAccountModal open={modal === 'va'} onClose={() => setModal(null)} />
      <PaymentLinkModal open={modal === 'link'} onClose={() => setModal(null)} />
      <TransactionDrawer tx={tx} onClose={() => setTx(null)} />
    </>
  );
}
