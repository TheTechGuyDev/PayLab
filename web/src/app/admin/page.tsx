'use client';

import Link from 'next/link';
import { BarChart, Notice, PageHeader, Section, StatCard } from '@/components/ui';
import { LoadState } from '@/components/merchant-session';
import { useApi } from '@/lib/use-api';
import { naira, number, percent } from '@/lib/format';

interface Overview {
  processed_today: number;
  payments_today: number;
  fees_today: number;
  success_rate: number | null;
  fee_revenue_total: number;
  bank_settlement_balance: number;
  merchants: number;
  active_merchants: number;
  pending_kyc: number;
  open_reviews: number;
  payouts_processing: number;
  webhooks_retrying: number;
  webhooks_failed: number;
  hourly: { hour: number; amount: number }[];
}

export default function AdminOverview() {
  const { data: o, loading, error, reload } = useApi<Overview>('/admin/overview?mode=test');

  return (
    <>
      <PageHeader title="Today across all merchants" description="Live figures from the PayLab API, test mode. All money movement is simulated." />
      <LoadState loading={loading} error={error} onRetry={reload}>
        {o ? (
          <>
            {o.open_reviews ? (
              <Notice kind="warn">
                {o.open_reviews} payment{o.open_reviews === 1 ? '' : 's'} on hold for review.{' '}
                <Link href="/admin/reconciliation/" className="font-medium underline">Review now</Link>
              </Notice>
            ) : null}

            <section aria-label="Platform totals" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard label="Processed today" value={naira(o.processed_today, { compact: true })} note={`${number(o.payments_today)} payments`} />
              <StatCard label="Fees earned today" value={naira(o.fees_today)} note={`All time: ${naira(o.fee_revenue_total)}`} tone="good" />
              <StatCard label="Merchants" value={number(o.merchants)} note={`${number(o.active_merchants)} active, ${number(o.pending_kyc)} awaiting KYC`} />
              <StatCard label="Success rate, 24 hours" value={o.success_rate === null ? 'No data' : percent(o.success_rate)} note={`${o.payouts_processing} payouts processing`} />
            </section>

            <div className="flex flex-wrap gap-4">
              <div className="card min-w-0 flex-[2_1_520px] p-5">
                <h2 className="mb-5 text-base font-semibold">Volume by hour, today</h2>
                <BarChart
                  data={o.hourly.map((h) => ({ label: h.hour % 3 === 0 ? `${h.hour}h` : '', value: h.amount }))}
                  highlight={o.hourly.reduce((bi, h, i, arr) => (h.amount > arr[bi].amount ? i : bi), 0)}
                  label="Processed volume for each hour of today, Lagos time"
                  format={(v) => naira(v, { compact: true })}
                />
              </div>
              <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
                <Section title="Money held at the partner bank">
                  <p className="text-2xl font-semibold">{naira(o.bank_settlement_balance)}</p>
                  <p className="mt-1 text-[13px] text-ink-soft">The simulated settlement account balance. It should equal everything we owe merchants plus our fees.</p>
                  <Link href="/admin/ledger/" className="mt-3 inline-block text-sm font-medium text-brand hover:underline">Check the ledger</Link>
                </Section>
                <Section title="Webhook deliveries">
                  <p className="text-sm">{number(o.webhooks_retrying)} retrying, {number(o.webhooks_failed)} gave up</p>
                  <Link href="/admin/webhooks/" className="mt-3 inline-block text-sm font-medium text-brand hover:underline">See endpoints</Link>
                </Section>
              </div>
            </div>
          </>
        ) : null}
      </LoadState>
    </>
  );
}
