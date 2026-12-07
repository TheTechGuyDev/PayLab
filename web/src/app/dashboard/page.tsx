'use client';

import Link from 'next/link';
import { useState } from 'react';
import { BarChart, Badge, DataTable, PageHeader, Section, StatCard, type Column } from '@/components/ui';
import { TestBanner } from '@/components/shell';
import { DemoBanner, LoadState, useSession } from '@/components/merchant-session';
import { TransactionDrawer } from '@/components/transaction-drawer';
import { PaymentLinkModal, PayoutModal, VirtualAccountModal } from '@/components/merchant-modals';
import { useApi } from '@/lib/use-api';
import type { Page, Payment, Summary } from '@/lib/types';
import { maskAccount, naira, timeOnly } from '@/lib/format';

const columns: Column<Payment>[] = [
  { key: 'ref', header: 'Reference', render: (t) => <span className="font-mono text-[13px]">{t.reference}</span> },
  { key: 'customer', header: 'Customer', render: (t) => t.email },
  { key: 'amount', header: 'Amount', render: (t) => naira(t.amount), align: 'right' },
  { key: 'status', header: 'Status', render: (t) => <Badge status={t.status} /> },
  { key: 'time', header: 'Time', render: (t) => <span className="text-ink-soft">{timeOnly(t.created_at)}</span> },
];

function greeting() {
  const h = Number(new Date().toLocaleString('en-NG', { hour: 'numeric', hour12: false, timeZone: 'Africa/Lagos' }));
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

/** Settlement runs daily at 17:00 Lagos time. */
function settleDay() {
  const hour = Number(new Date().toLocaleString('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', hour12: false }));
  return hour >= 17 ? 'tomorrow' : 'today';
}

export default function MerchantHome() {
  const { me, base } = useSession();
  const summary = useApi<Summary>(`${base}/summary`);
  const recent = useApi<Page<Payment>>(`${base}/payments?limit=6`);
  const [modal, setModal] = useState<'payout' | 'va' | 'link' | null>(null);
  const [tx, setTx] = useState<Payment | null>(null);
  const reload = () => {
    summary.reload();
    recent.reload();
  };
  const s = summary.data;
  const days = s?.last_7_days ?? [];
  const best = days.reduce((bi, d, i) => (d.amount > (days[bi]?.amount ?? 0) ? i : bi), 0);

  return (
    <>
      <PageHeader
        title={`${greeting()}, ${me.user.first_name}`}
        description={me.business.name}
        actions={<button type="button" className="btn-primary" onClick={() => setModal('link')}>Create payment link</button>}
      />
      <DemoBanner />
      <TestBanner />

      <section aria-label="Summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Collected today" value={s ? naira(s.collected_today) : '...'} note={s ? `${s.payments_today} ${s.payments_today === 1 ? 'payment' : 'payments'}` : undefined} tone="good" />
        <StatCard label="Available balance" value={s ? naira(s.balances.available) : '...'} note="Ready to pay out" />
        <StatCard label="Pending settlement" value={s ? naira(s.balances.pending) : '...'} note={`Settles ${settleDay()} at 5:00 pm`} />
        <StatCard label="Success rate" value={s?.success_rate != null ? `${s.success_rate}%` : '-'} note="Last 7 days" />
      </section>
      {s && s.balances.reserved > 0 ? (
        <p className="rounded-lg bg-warn-bg px-4 py-3 text-sm text-warn-ink">{naira(s.balances.reserved)} is held for review because the amount received didn&apos;t match. PayLab will contact you.</p>
      ) : null}

      <div className="flex flex-wrap gap-4">
        <div className="card min-w-0 flex-[2_1_520px] p-5">
          <div className="mb-5 flex items-baseline justify-between">
            <h2 className="text-base font-semibold">Collections, last 7 days</h2>
            <span className="text-[13px] text-ink-soft">{naira(days.reduce((t, d) => t + d.amount, 0), { compact: true })} total</span>
          </div>
          <LoadState loading={summary.loading} error={summary.error} onRetry={summary.reload}>
            <BarChart data={days.map((d) => ({ label: d.day, value: d.amount }))} highlight={best} label="Daily collections for the last 7 days" format={(v) => naira(v, { compact: true })} />
          </LoadState>
        </div>
        <div className="flex min-w-0 flex-[1_1_280px] flex-col gap-4">
          <div className="card flex flex-col gap-2.5 p-5">
            <h2 className="mb-1 text-base font-semibold">Quick actions</h2>
            <button type="button" className="btn-secondary justify-start" onClick={() => setModal('payout')}>Send a payout</button>
            <button type="button" className="btn-secondary justify-start" onClick={() => setModal('va')}>New virtual account</button>
            <Link href="/dashboard/developers/?tab=simulator" className="btn-secondary justify-start">Simulate a bank transfer</Link>
          </div>
          <div className="rounded-xl bg-side p-5 text-white">
            <p className="text-[13px] text-[#AAB4C2]">Settlement account</p>
            {s?.settlement_account ? (
              <>
                <p className="mt-1.5 text-base font-semibold">{s.settlement_account.account_name} {maskAccount(s.settlement_account.account_number)}</p>
                <p className="mt-1.5 text-[13px] text-[#AAB4C2]">Paid out daily at 5:00 pm</p>
              </>
            ) : (
              <Link href="/dashboard/settings/?tab=settlement" className="mt-1.5 inline-block font-medium text-mint hover:underline">Add your bank account</Link>
            )}
          </div>
        </div>
      </div>

      <Section title="Recent transactions" flush action={<Link href="/dashboard/transactions/" className="text-sm font-medium text-brand hover:underline">View all</Link>}>
        <LoadState loading={recent.loading} error={recent.error} empty={recent.data?.data.length === 0 && 'No payments yet. Create a payment link or call POST /v1/payments to start.'} onRetry={recent.reload}>
          <DataTable columns={columns} rows={recent.data?.data ?? []} onRowClick={setTx} />
        </LoadState>
      </Section>

      <PayoutModal open={modal === 'payout'} onClose={() => setModal(null)} onDone={reload} />
      <VirtualAccountModal open={modal === 'va'} onClose={() => setModal(null)} onDone={reload} />
      <PaymentLinkModal open={modal === 'link'} onClose={() => setModal(null)} />
      <TransactionDrawer tx={tx} onClose={() => setTx(null)} onChanged={reload} />
    </>
  );
}
