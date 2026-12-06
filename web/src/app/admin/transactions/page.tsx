'use client';

import { Badge, DataTable, PageHeader, Pager, TableToolbar, useTable, type Column } from '@/components/ui';
import { allTransactions } from '@/lib/mock-admin';
import { dateTime, naira } from '@/lib/format';

type Row = (typeof allTransactions)[number];

const columns: Column<Row>[] = [
  { key: 'ref', header: 'Reference', render: (t) => <span className="font-mono text-[13px]">{t.reference}</span> },
  { key: 'merchant', header: 'Merchant', render: (t) => t.merchant },
  { key: 'channel', header: 'Channel', render: (t) => t.channel },
  { key: 'partner', header: 'Routed via', render: (t) => <span className="text-ink-soft">{t.partner}</span> },
  { key: 'amount', header: 'Amount', render: (t) => naira(t.amount), align: 'right' },
  { key: 'fee', header: 'Fee', render: (t) => <span className="text-ink-soft">{naira(t.fee)}</span>, align: 'right' },
  { key: 'status', header: 'Status', render: (t) => <Badge status={t.status} /> },
  { key: 'date', header: 'Date', render: (t) => <span className="text-ink-soft">{dateTime(t.createdAt)}</span> },
];

export default function AdminTransactionsPage() {
  const table = useTable(allTransactions, { search: (t) => `${t.reference} ${t.merchant} ${t.channel} ${t.partner} |${t.status}|` });
  return (
    <>
      <PageHeader title="Transactions" description="All collections across every merchant and partner bank." />
      <section className="card overflow-hidden">
        <TableToolbar
          query={table.query}
          onQuery={table.setQuery}
          placeholder="Search reference, merchant or bank"
          filter={table.filter}
          onFilter={table.setFilter}
          filters={[
            { value: 'all', label: 'All statuses' },
            { value: 'successful', label: 'Successful' },
            { value: 'pending', label: 'Pending' },
            { value: 'failed', label: 'Failed' },
          ]}
        />
        <DataTable columns={columns} rows={table.visible} />
        <Pager page={table.page} pages={table.pages} total={table.total} onPage={table.setPage} />
      </section>
    </>
  );
}
