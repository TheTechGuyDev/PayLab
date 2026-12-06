'use client';

import { useState } from 'react';
import { Badge, DataTable, PageHeader, Pager, TableToolbar, useTable, type Column } from '@/components/ui';
import { TestBanner } from '@/components/shell';
import { Icon } from '@/components/icons';
import { TransactionDrawer } from '@/components/transaction-drawer';
import { transactions, type Transaction } from '@/lib/mock-merchant';
import { dateTime, naira } from '@/lib/format';
import { downloadCsv } from '@/lib/csv';

const columns: Column<Transaction>[] = [
  { key: 'ref', header: 'Reference', render: (t) => <span className="font-mono text-[13px]">{t.reference}</span> },
  { key: 'customer', header: 'Customer', render: (t) => (
    <div>
      <div>{t.customer.name}</div>
      <div className="text-xs text-ink-soft">{t.customer.email}</div>
    </div>
  ) },
  { key: 'channel', header: 'Channel', render: (t) => t.channel },
  { key: 'amount', header: 'Amount', render: (t) => naira(t.amount), align: 'right' },
  { key: 'fee', header: 'Fee', render: (t) => <span className="text-ink-soft">{naira(t.fee)}</span>, align: 'right' },
  { key: 'status', header: 'Status', render: (t) => <Badge status={t.status} /> },
  { key: 'date', header: 'Date', render: (t) => <span className="text-ink-soft">{dateTime(t.createdAt)}</span> },
];

const search = (t: Transaction) => `${t.reference} ${t.customer.name} ${t.customer.email} ${t.channel} |${t.status}|`;

export default function TransactionsPage() {
  const table = useTable(transactions, { search });
  const [tx, setTx] = useState<Transaction | null>(null);

  return (
    <>
      <PageHeader
        title="Transactions"
        description="Every payment your customers made, with its status as confirmed by the bank."
        actions={
          <button
            type="button"
            className="btn-secondary"
            onClick={() =>
              downloadCsv(
                'paylab-transactions.csv',
                ['Reference', 'Customer', 'Email', 'Channel', 'Amount (NGN)', 'Fee (NGN)', 'Status', 'Date'],
                transactions.map((t) => [t.reference, t.customer.name, t.customer.email, t.channel, t.amount / 100, t.fee / 100, t.status, t.createdAt]),
              )
            }
          >
            <Icon name="download" size={16} />
            Export CSV
          </button>
        }
      />
      <TestBanner />
      <section className="card overflow-hidden">
        <TableToolbar
          query={table.query}
          onQuery={table.setQuery}
          placeholder="Search reference, customer or email"
          filter={table.filter}
          onFilter={table.setFilter}
          filters={[
            { value: 'all', label: 'All statuses' },
            { value: 'successful', label: 'Successful' },
            { value: 'pending', label: 'Pending' },
            { value: 'failed', label: 'Failed' },
            { value: 'refunded', label: 'Refunded' },
          ]}
        />
        <DataTable columns={columns} rows={table.visible} onRowClick={setTx} empty="No transactions match your search." />
        <Pager page={table.page} pages={table.pages} total={table.total} onPage={table.setPage} />
      </section>
      <TransactionDrawer tx={tx} onClose={() => setTx(null)} />
    </>
  );
}
