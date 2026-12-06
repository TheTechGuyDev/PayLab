'use client';

import { useState } from 'react';
import { Badge, DataTable, PageHeader, Pager, TableToolbar, useTable, type Column } from '@/components/ui';
import { allPayouts } from '@/lib/mock-admin';
import { dateTime, naira } from '@/lib/format';

type Row = (typeof allPayouts)[number];

export default function AdminPayoutsPage() {
  const [overrides, setOverrides] = useState<Record<string, Row['status']>>({});
  const rows = allPayouts.map((p) => ({ ...p, status: overrides[p.id] ?? p.status }));
  const table = useTable(rows, { search: (p) => `${p.reference} ${p.merchant} ${p.beneficiary} ${p.bank} |${p.status}|` });

  const columns: Column<Row>[] = [
    { key: 'ref', header: 'Reference', render: (p) => <span className="font-mono text-[13px]">{p.reference}</span> },
    { key: 'merchant', header: 'Merchant', render: (p) => p.merchant },
    { key: 'to', header: 'Beneficiary', render: (p) => (
      <div>
        <div>{p.beneficiary}</div>
        <div className="text-xs text-ink-soft">{p.bank}</div>
      </div>
    ) },
    { key: 'amount', header: 'Amount', render: (p) => naira(p.amount), align: 'right' },
    { key: 'status', header: 'Status', render: (p) => <Badge status={p.status} /> },
    { key: 'date', header: 'Date', render: (p) => <span className="text-ink-soft">{dateTime(p.createdAt)}</span> },
    { key: 'act', header: '', render: (p) =>
      p.status === 'held' ? (
        <div className="flex gap-2">
          <button type="button" className="btn-secondary btn-sm" onClick={() => setOverrides((o) => ({ ...o, [p.id]: 'processing' }))}>Release</button>
          <button type="button" className="btn-secondary btn-sm" onClick={() => setOverrides((o) => ({ ...o, [p.id]: 'failed' }))}>Cancel</button>
        </div>
      ) : null,
    },
  ];

  return (
    <>
      <PageHeader title="Payouts" description="Outgoing transfers for all merchants. Held payouts wait for a compliance decision." />
      <section className="card overflow-hidden">
        <TableToolbar
          query={table.query}
          onQuery={table.setQuery}
          placeholder="Search reference, merchant or beneficiary"
          filter={table.filter}
          onFilter={table.setFilter}
          filters={[
            { value: 'all', label: 'All statuses' },
            { value: 'held', label: 'Held' },
            { value: 'processing', label: 'Processing' },
            { value: 'successful', label: 'Successful' },
            { value: 'failed', label: 'Failed' },
          ]}
        />
        <DataTable columns={columns} rows={table.visible} />
        <Pager page={table.page} pages={table.pages} total={table.total} onPage={table.setPage} />
      </section>
    </>
  );
}
