'use client';

import { Badge, DataTable, PageHeader, Pager, TableToolbar, useTable, type Column } from '@/components/ui';
import { LoadState } from '@/components/merchant-session';
import { useApi } from '@/lib/use-api';
import { dateTime, naira } from '@/lib/format';
import type { Payout } from '@/lib/types';

const PURPOSE: Record<Payout['purpose'], string> = { transfer: 'Transfer', refund: 'Refund', settlement: 'Settlement', split: 'Split' };

const columns: Column<Payout>[] = [
  { key: 'ref', header: 'Reference', render: (p) => <span className="font-mono text-[13px]">{p.reference}</span> },
  { key: 'merchant', header: 'Merchant', render: (p) => p.merchant ?? '-' },
  { key: 'purpose', header: 'Type', render: (p) => PURPOSE[p.purpose] ?? p.purpose },
  { key: 'to', header: 'Beneficiary', render: (p) => (
    <div>
      <div>{p.recipient.account_name}</div>
      <div className="text-xs text-ink-soft">{p.recipient.account_number}</div>
    </div>
  ) },
  { key: 'amount', header: 'Amount', render: (p) => naira(p.amount), align: 'right' },
  { key: 'status', header: 'Status', render: (p) => <Badge status={p.status} /> },
  { key: 'date', header: 'Created', render: (p) => <span className="text-ink-soft">{dateTime(p.created_at)}</span> },
];

export default function AdminPayoutsPage() {
  const { data, loading, error, reload } = useApi<{ data: Payout[] }>('/admin/payouts?mode=test');
  const table = useTable(data?.data ?? [], { search: (p) => `${p.reference} ${p.merchant ?? ''} ${p.recipient.account_name} |${p.status}|` });
  return (
    <>
      <PageHeader title="Payouts" description="Outgoing transfers, refunds and settlements for every merchant, test mode." />
      <section className="card overflow-hidden">
        <TableToolbar
          query={table.query}
          onQuery={table.setQuery}
          placeholder="Search reference, merchant or beneficiary"
          filter={table.filter}
          onFilter={table.setFilter}
          filters={[
            { value: 'all', label: 'All statuses' },
            { value: 'processing', label: 'Processing' },
            { value: 'succeeded', label: 'Succeeded' },
            { value: 'failed', label: 'Failed' },
            { value: 'reversed', label: 'Reversed' },
          ]}
        />
        <LoadState loading={loading} error={error} empty={!table.total && 'No payouts match.'} onRetry={reload}>
          <DataTable columns={columns} rows={table.visible} />
          <Pager page={table.page} pages={table.pages} total={table.total} onPage={table.setPage} />
        </LoadState>
      </section>
    </>
  );
}
