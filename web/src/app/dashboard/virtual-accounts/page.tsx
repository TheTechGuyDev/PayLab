'use client';

import { useState } from 'react';
import { Badge, DataTable, PageHeader, Pager, TableToolbar, useTable, type Column } from '@/components/ui';
import { TestBanner } from '@/components/shell';
import { Icon } from '@/components/icons';
import { VirtualAccountModal } from '@/components/merchant-modals';
import { virtualAccounts, type VirtualAccount } from '@/lib/mock-merchant';
import { dateOnly, naira } from '@/lib/format';

const columns: Column<VirtualAccount>[] = [
  { key: 'number', header: 'Account number', render: (v) => <span className="font-mono">{v.accountNumber}</span> },
  { key: 'name', header: 'Account name', render: (v) => v.accountName },
  { key: 'bank', header: 'Bank', render: (v) => v.bank },
  { key: 'type', header: 'Type', render: (v) => <Badge status={v.type} /> },
  { key: 'received', header: 'Received', render: (v) => naira(v.received), align: 'right' },
  { key: 'status', header: 'Status', render: (v) => <Badge status={v.status} /> },
  { key: 'created', header: 'Created', render: (v) => <span className="text-ink-soft">{dateOnly(v.createdAt)}</span> },
];

export default function VirtualAccountsPage() {
  const [open, setOpen] = useState(false);
  const table = useTable(virtualAccounts, { search: (v) => `${v.accountNumber} ${v.accountName} ${v.customer} |${v.type}| |${v.status}|` });

  return (
    <>
      <PageHeader
        title="Virtual accounts"
        description="Bank account numbers your customers or users can transfer to. Every credit is matched to them automatically."
        actions={
          <button type="button" className="btn-primary" onClick={() => setOpen(true)}>
            <Icon name="plus" size={16} />
            New virtual account
          </button>
        }
      />
      <TestBanner />
      <div className="grid gap-4 md:grid-cols-3">
        <div className="card p-5 text-sm">
          <h2 className="font-semibold">Static</h2>
          <p className="mt-1 text-ink-soft">One permanent number per customer. Best for wallets, fintech apps and repeat buyers.</p>
        </div>
        <div className="card p-5 text-sm">
          <h2 className="font-semibold">Dynamic</h2>
          <p className="mt-1 text-ink-soft">A new number per payment that expires. Best for checkout, invoices and one-off fees.</p>
        </div>
        <div className="card p-5 text-sm">
          <h2 className="font-semibold">What it is</h2>
          <p className="mt-1 text-ink-soft">A collection number from our partner bank, not a separate bank account. Funds sit in the pooled account until settlement.</p>
        </div>
      </div>
      <section className="card overflow-hidden">
        <TableToolbar
          query={table.query}
          onQuery={table.setQuery}
          placeholder="Search number, name or customer"
          filter={table.filter}
          onFilter={table.setFilter}
          filters={[
            { value: 'all', label: 'All accounts' },
            { value: 'static', label: 'Static' },
            { value: 'dynamic', label: 'Dynamic' },
            { value: 'expired', label: 'Expired' },
          ]}
        />
        <DataTable columns={columns} rows={table.visible} />
        <Pager page={table.page} pages={table.pages} total={table.total} onPage={table.setPage} />
      </section>
      <VirtualAccountModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
