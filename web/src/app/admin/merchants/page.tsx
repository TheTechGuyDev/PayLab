'use client';

import { useState } from 'react';
import { Badge, DataTable, DetailRows, Modal, Notice, PageHeader, Pager, TableToolbar, useTable, type Column } from '@/components/ui';
import { merchants, type Merchant } from '@/lib/mock-admin';
import { dateOnly, naira, number, percent } from '@/lib/format';

const columns: Column<Merchant>[] = [
  { key: 'name', header: 'Merchant', render: (m) => (
    <div>
      <div>{m.name}</div>
      <div className="text-xs text-ink-soft">{m.owner}</div>
    </div>
  ) },
  { key: 'industry', header: 'Industry', render: (m) => m.industry },
  { key: 'tier', header: 'KYC tier', render: (m) => `Tier ${m.tier}` },
  { key: 'vol', header: 'Volume, 30 days', render: (m) => naira(m.volume30d, { compact: true }), align: 'right' },
  { key: 'rate', header: 'Success', render: (m) => (m.successRate ? percent(m.successRate) : '-'), align: 'right' },
  { key: 'status', header: 'Status', render: (m) => <Badge status={m.status} /> },
];

export default function MerchantsPage() {
  const table = useTable(merchants, { search: (m) => `${m.name} ${m.owner} ${m.industry} |${m.status}|` });
  const [selected, setSelected] = useState<Merchant | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const close = () => {
    setSelected(null);
    setDone(null);
  };

  return (
    <>
      <PageHeader title="Merchants" description="Every business on PayLab, from online shops to fintech apps, schools and ride-hailing platforms." />
      <section className="card overflow-hidden">
        <TableToolbar
          query={table.query}
          onQuery={table.setQuery}
          placeholder="Search merchant, owner or industry"
          filter={table.filter}
          onFilter={table.setFilter}
          filters={[
            { value: 'all', label: 'All statuses' },
            { value: 'active', label: 'Active' },
            { value: 'pending_kyc', label: 'Pending KYC' },
            { value: 'restricted', label: 'Restricted' },
            { value: 'suspended', label: 'Suspended' },
          ]}
        />
        <DataTable columns={columns} rows={table.visible} onRowClick={setSelected} />
        <Pager page={table.page} pages={table.pages} total={table.total} onPage={table.setPage} />
      </section>

      <Modal open={!!selected} title={selected?.name ?? ''} onClose={close} side>
        {selected ? (
          <div className="flex flex-col gap-6">
            <Badge status={selected.status} />
            <DetailRows
              rows={[
                ['Owner', selected.owner],
                ['Industry', selected.industry],
                ['KYC tier', `Tier ${selected.tier}`],
                ['Volume, 30 days', naira(selected.volume30d)],
                ['Transactions, 30 days', number(selected.transactions30d)],
                ['Joined', dateOnly(selected.joinedAt)],
                ['Merchant ID', <span key="id" className="font-mono text-xs">{selected.id}</span>],
              ]}
            />
            {done ? <Notice kind="good">{done} (simulated). Logged in the audit trail.</Notice> : null}
            <div className="grid grid-cols-2 gap-3">
              <button type="button" className="btn-secondary" onClick={() => setDone('Payouts paused')}>Pause payouts</button>
              <button type="button" className="btn-secondary" onClick={() => setDone('Settlement held 24 hours')}>Hold settlement</button>
              <button type="button" className="btn-secondary" onClick={() => setDone('Limits changed')}>Change limits</button>
              <button type="button" className="btn-danger" onClick={() => setDone('Merchant suspended')}>Suspend</button>
            </div>
          </div>
        ) : null}
      </Modal>
    </>
  );
}
