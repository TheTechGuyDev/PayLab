'use client';

import Link from 'next/link';
import { Badge, BarChart, DataTable, PageHeader, Section, StatCard, type Column } from '@/components/ui';
import { hourly, kycQueue, partners, platform, reconRuns, riskAlerts, type KycCase } from '@/lib/mock-admin';
import { dateTime, naira, number } from '@/lib/format';

const kycColumns: Column<KycCase>[] = [
  { key: 'b', header: 'Business', render: (k) => k.business },
  { key: 't', header: 'Type', render: (k) => k.type },
  { key: 'r', header: 'Risk', render: (k) => <Badge status={k.risk} /> },
  { key: 's', header: 'Submitted', render: (k) => <span className="text-ink-soft">{dateTime(k.submittedAt)}</span> },
];

export default function AdminOverview() {
  const lastRecon = reconRuns[0];
  const net = platform.feeRevenueToday - platform.partnerCostToday;
  return (
    <>
      <PageHeader title="Today across all merchants" description="Platform overview · simulated data" />

      <section aria-label="Platform totals" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total processed" value={naira(platform.processedToday, { compact: true })} note={`${number(platform.transactionsToday)} transactions`} />
        <StatCard label="Fee revenue" value={naira(platform.feeRevenueToday)} note={`After partner bank costs: ${naira(net)}`} tone="good" />
        <StatCard label="Active merchants" value={number(platform.activeMerchants)} note={`${platform.pendingKyc} awaiting KYC review`} />
        <StatCard label="Open risk alerts" value={String(platform.openAlerts)} note={`${platform.highAlerts} high priority`} tone="bad" />
      </section>

      <div className="flex flex-wrap gap-4">
        <div className="card min-w-0 flex-[2_1_520px] p-5">
          <div className="mb-5 flex items-baseline justify-between">
            <h2 className="text-base font-semibold">Volume by hour, today</h2>
            <span className="text-[13px] text-ink-soft">Success rate {platform.successRate}%</span>
          </div>
          <BarChart
            data={hourly.map((h) => ({ label: h.hour % 3 === 0 ? `${h.hour}h` : '', value: h.amount }))}
            highlight={hourly.reduce((bi, h, i, arr) => (h.amount > arr[bi].amount ? i : bi), 0)}
            label="Hourly processed volume today, peaking in the evening"
            format={(v) => naira(v, { compact: true })}
          />
        </div>
        <div className="card min-w-0 flex-[1_1_300px] p-5">
          <h2 className="mb-4 text-base font-semibold">Bank partner health</h2>
          <ul className="flex flex-col divide-y divide-line-soft">
            {partners.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-medium">{p.name}</p>
                  <p className="text-[13px] text-ink-soft">{p.services.join(', ')} · {number(p.latencyMs)} ms</p>
                </div>
                <Badge status={p.status}>{p.status === 'degraded' ? 'Slow' : 'Healthy'}</Badge>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="flex flex-wrap gap-4">
        <div className="min-w-0 flex-[3_1_520px]">
          <Section title="KYC review queue" flush action={<Link href="/admin/kyc/" className="text-sm font-medium text-brand hover:underline">Open queue</Link>}>
            <DataTable columns={kycColumns} rows={kycQueue.slice(0, 4)} />
          </Section>
        </div>
        <div className="flex min-w-0 flex-[2_1_320px] flex-col gap-4">
          <Section title="Reconciliation, yesterday">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg bg-canvas p-3"><p className="text-xs text-ink-soft">Matched</p><p className="mt-1 text-lg font-semibold">{number(lastRecon.matched)}</p></div>
              <div className="rounded-lg bg-canvas p-3"><p className="text-xs text-ink-soft">Unmatched</p><p className="mt-1 text-lg font-semibold text-bad-ink">{lastRecon.unmatched}</p></div>
              <div className="rounded-lg bg-canvas p-3"><p className="text-xs text-ink-soft">Ledger vs bank</p><p className="mt-1 text-lg font-semibold">{naira(lastRecon.difference)}</p></div>
            </div>
            <Link href="/admin/reconciliation/" className="mt-4 inline-block text-sm font-medium text-brand hover:underline">Review unmatched items</Link>
          </Section>
          <Section title="Risk alerts" action={<Link href="/admin/risk/" className="text-sm font-medium text-brand hover:underline">See all</Link>}>
            <ul className="flex flex-col gap-3">
              {riskAlerts.filter((a) => a.status !== 'closed').slice(0, 3).map((a) => (
                <li key={a.id} className={`rounded-lg p-3 ${a.severity === 'high' ? 'bg-bad-bg' : 'bg-warn-bg'}`}>
                  <p className={`text-sm font-medium ${a.severity === 'high' ? 'text-bad-ink' : 'text-warn-ink'}`}>
                    {a.severity === 'high' ? 'High' : 'Medium'} · {a.rule}
                  </p>
                  <p className="mt-1 text-[13px] text-ink">{a.merchant}: {a.detail}</p>
                </li>
              ))}
            </ul>
          </Section>
        </div>
      </div>
    </>
  );
}
