'use client';

import { useState } from 'react';
import { DataTable, DetailRows, Modal, PageHeader, Pager, TableToolbar, useTable, type Column } from '@/components/ui';
import { customers, transactions, type Customer } from '@/lib/mock-merchant';
import { dateOnly, naira } from '@/lib/format';

const columns: Column<Customer>[] = [
  { key: 'name', header: 'Name', render: (c) => c.name },
  { key: 'email', header: 'Email', render: (c) => <span className="text-ink-soft">{c.email}</span> },
  { key: 'phone', header: 'Phone', render: (c) => c.phone },
  { key: 'payments', header: 'Payments', render: (c) => c.payments, align: 'right' },
  { key: 'spent', header: 'Total spent', render: (c) => naira(c.totalSpent), align: 'right' },
  { key: 'since', header: 'Customer since', render: (c) => <span className="text-ink-soft">{dateOnly(c.createdAt)}</span> },
];

export default function CustomersPage() {
  const table = useTable(customers, { search: (c) => `${c.name} ${c.email} ${c.phone}` });
  const [selected, setSelected] = useState<Customer | null>(null);
  const recent = selected ? transactions.filter((t) => t.customer.name === selected.name).slice(0, 5) : [];

  return (
    <>
      <PageHeader title="Customers" description="People who have paid you. PayLab creates a customer record the first time someone pays." />
      <section className="card overflow-hidden">
        <TableToolbar query={table.query} onQuery={table.setQuery} placeholder="Search name, email or phone" />
        <DataTable columns={columns} rows={table.visible} onRowClick={setSelected} />
        <Pager page={table.page} pages={table.pages} total={table.total} onPage={table.setPage} />
      </section>
      <Modal open={!!selected} title={selected?.name ?? ''} onClose={() => setSelected(null)} side>
        {selected ? (
          <div className="flex flex-col gap-6">
            <DetailRows
              rows={[
                ['Email', selected.email],
                ['Phone', selected.phone],
                ['Payments', selected.payments],
                ['Total spent', naira(selected.totalSpent)],
                ['Customer since', dateOnly(selected.createdAt)],
                ['Customer ID', <span key="id" className="font-mono text-xs">{selected.id}</span>],
              ]}
            />
            <div>
              <h3 className="mb-2 text-sm font-semibold">Recent payments</h3>
              {recent.length ? (
                <ul className="divide-y divide-line-soft text-sm">
                  {recent.map((t) => (
                    <li key={t.id} className="flex justify-between py-2">
                      <span className="font-mono text-[13px]">{t.reference}</span>
                      <span>{naira(t.amount)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-ink-soft">No payments in the sample data.</p>
              )}
            </div>
          </div>
        ) : null}
      </Modal>
    </>
  );
}
