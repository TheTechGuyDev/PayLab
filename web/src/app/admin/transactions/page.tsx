'use client';

import { Badge, DataTable, PageHeader, Pager, TableToolbar, useTable, type Column } from '@/components/ui';
import { LoadState } from '@/components/merchant-session';
import { useApi } from '@/lib/use-api';
import { dateTime, naira } from '@/lib/format';
import type { Payment } from '@/lib/types';

const CHANNEL: Record<string, string> = { bank_transfer: 'Bank transfer', virtual_account: 'Virtual account', card: 'Card' };

const columns: Column<Payment>[] = [
  { key: 'ref', header: 'Reference', render: (t) => <span className="font-mono text-[13px]">{t.reference}</span> },
  { key: 'merchant', header: 'Merchant', render: (t) => t.merchant ?? '-' },
  { key: 'channel', header: 'Channel', render: (t) => (t.channel ? CHANNEL[t.channel] : '-') },
  { key: 'amount', header: 'Amount', render: (t) => naira(t.amount_received ?? t.amount), align: 'right' },
  { key: 'fee', header: 'Fee', render: (t) => <span className="text-ink-soft">{naira(t.fee)}</span>, align: 'right' },
  { key: 'status', header: 'Status', render: (t) => <Badge status={t.status} /> },
  { key: 'date', header: 'Created', render: (t) => <span className="text-ink-soft">{dateTime(t.created_at)}</span> },
];

export default function AdminTransactionsPage() {
  const { data, loading, error, reload } = useApi<{ data: Payment[] }>('/admin/transactions?mode=test');
  const table = useTable(data?.data ?? [], { search: (t) => `${t.reference} ${t.id} ${t.merchant ?? ''} ${t.email} |${t.status}|` });
  return (
    <>
      <PageHeader title="Transactions" description="The latest 200 payments across every merchant, test mode." />
      <section className="card overflow-hidden">
        <TableToolbar
          query={table.query}
          onQuery={table.setQuery}
          placeholder="Search reference, merchant or email"
          filter={table.filter}
          onFilter={table.setFilter}
          filters={[
            { value: 'all', label: 'All statuses' },
            { value: 'succeeded', label: 'Succeeded' },
            { value: 'pending', label: 'Pending' },
            { value: 'requires_review', label: 'In review' },
            { value: 'failed', label: 'Failed' },
            { value: 'refunded', label: 'Refunded' },
          ]}
        />
        <LoadState loading={loading} error={error} empty={!table.total && 'No payments match.'} onRetry={reload}>
          <DataTable columns={columns} rows={table.visible} />
          <Pager page={table.page} pages={table.pages} total={table.total} onPage={table.setPage} />
        </LoadState>
      </section>
    </>
  );
}
