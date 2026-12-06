'use client';

import { Badge, DataTable, PageHeader, StatCard, type Column } from '@/components/ui';
import { Icon } from '@/components/icons';
import { business, settlements, type Settlement } from '@/lib/mock-merchant';
import { dateOnly, maskAccount, naira, number } from '@/lib/format';
import { downloadCsv } from '@/lib/csv';

const columns: Column<Settlement>[] = [
  { key: 'date', header: 'Date', render: (s) => dateOnly(s.date) },
  { key: 'count', header: 'Payments', render: (s) => number(s.transactions), align: 'right' },
  { key: 'gross', header: 'Gross', render: (s) => naira(s.gross), align: 'right' },
  { key: 'fees', header: 'Fees', render: (s) => <span className="text-ink-soft">{naira(s.fees)}</span>, align: 'right' },
  { key: 'net', header: 'Paid to you', render: (s) => <span className="font-medium">{naira(s.net)}</span>, align: 'right' },
  { key: 'status', header: 'Status', render: (s) => <Badge status={s.status} /> },
];

export default function SettlementsPage() {
  const last30 = settlements.reduce((s, x) => s + x.net, 0);
  return (
    <>
      <PageHeader
        title="Settlements"
        description={`Money PayLab has sent to your settlement account, ${business.settlementBank} ${maskAccount(business.settlementAccount)}.`}
        actions={
          <button
            type="button"
            className="btn-secondary"
            onClick={() =>
              downloadCsv(
                'paylab-settlements.csv',
                ['Date', 'Payments', 'Gross (NGN)', 'Fees (NGN)', 'Net (NGN)', 'Status'],
                settlements.map((s) => [s.date.slice(0, 10), s.transactions, s.gross / 100, s.fees / 100, s.net / 100, s.status]),
              )
            }
          >
            <Icon name="download" size={16} />
            Download statement
          </button>
        }
      />
      <section className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Next settlement" value={naira(settlements[0].net)} note="Today, 6:00 pm" />
        <StatCard label="Settled, last 12 days" value={naira(last30, { compact: true })} />
        <StatCard label="Schedule" value={business.settlementSchedule} note="Instant settlement unlocks after 30 days" />
      </section>
      <section className="card overflow-hidden">
        <DataTable columns={columns} rows={settlements} />
      </section>
    </>
  );
}
