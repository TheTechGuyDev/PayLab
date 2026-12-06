'use client';

import { useState } from 'react';
import { Badge, DataTable, DetailRows, Modal, PageHeader, Pager, StatCard, TableToolbar, useTable, type Column } from '@/components/ui';
import { TestBanner } from '@/components/shell';
import { Icon } from '@/components/icons';
import { PayoutModal } from '@/components/merchant-modals';
import { balances, payouts, type Payout } from '@/lib/mock-merchant';
import { dateTime, naira } from '@/lib/format';

const columns: Column<Payout>[] = [
  { key: 'ref', header: 'Reference', render: (p) => <span className="font-mono text-[13px]">{p.reference}</span> },
  { key: 'to', header: 'Beneficiary', render: (p) => (
    <div>
      <div>{p.beneficiary}</div>
      <div className="text-xs text-ink-soft">{p.bank} · {p.account}</div>
    </div>
  ) },
  { key: 'narration', header: 'Narration', render: (p) => <span className="text-ink-soft">{p.narration}</span> },
  { key: 'amount', header: 'Amount', render: (p) => naira(p.amount), align: 'right' },
  { key: 'status', header: 'Status', render: (p) => <Badge status={p.status} /> },
  { key: 'date', header: 'Date', render: (p) => <span className="text-ink-soft">{dateTime(p.createdAt)}</span> },
];

export default function PayoutsPage() {
  const [open, setOpen] = useState<'single' | 'bulk' | null>(null);
  const [selected, setSelected] = useState<Payout | null>(null);
  const table = useTable(payouts, { search: (p) => `${p.reference} ${p.beneficiary} ${p.bank} ${p.account} |${p.status}|` });
  const sentThisMonth = payouts.filter((p) => p.status === 'successful').reduce((s, p) => s + p.amount, 0);

  return (
    <>
      <PageHeader
        title="Payouts"
        description="Send money from your PayLab balance to any Nigerian bank account: vendors, staff, sellers or riders."
        actions={
          <>
            <button type="button" className="btn-secondary" onClick={() => setOpen('bulk')}>
              Bulk payout (CSV)
            </button>
            <button type="button" className="btn-primary" onClick={() => setOpen('single')}>
              <Icon name="send" size={16} />
              Send payout
            </button>
          </>
        }
      />
      <TestBanner />
      <section className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Available to pay out" value={naira(balances.available)} />
        <StatCard label="Sent this month" value={naira(sentThisMonth)} note={`${payouts.filter((p) => p.status === 'successful').length} payouts`} />
        <StatCard label="Daily payout limit" value="₦5,000,000" note="Raise it in Settings after tier 3 KYC" />
      </section>
      <section className="card overflow-hidden">
        <TableToolbar
          query={table.query}
          onQuery={table.setQuery}
          placeholder="Search reference, name or account"
          filter={table.filter}
          onFilter={table.setFilter}
          filters={[
            { value: 'all', label: 'All statuses' },
            { value: 'successful', label: 'Successful' },
            { value: 'processing', label: 'Processing' },
            { value: 'failed', label: 'Failed' },
            { value: 'reversed', label: 'Reversed' },
          ]}
        />
        <DataTable columns={columns} rows={table.visible} onRowClick={setSelected} />
        <Pager page={table.page} pages={table.pages} total={table.total} onPage={table.setPage} />
      </section>

      <PayoutModal open={open === 'single'} onClose={() => setOpen(null)} />
      <Modal open={open === 'bulk'} title="Bulk payout" onClose={() => setOpen(null)}>
        <div className="flex flex-col gap-4 text-sm">
          <p className="text-ink-soft">Upload a CSV with columns: bank_code, account_number, amount, narration. Up to 1,000 rows per batch.</p>
          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed border-line p-8 text-center hover:bg-canvas">
            <Icon name="download" size={22} className="rotate-180 text-ink-soft" />
            <span className="font-medium">Choose a CSV file</span>
            <span className="text-xs text-ink-soft">We validate every account name before anything is sent.</span>
            <input type="file" accept=".csv" className="sr-only" />
          </label>
          <button type="button" className="btn-secondary" onClick={() => setOpen(null)}>
            Close
          </button>
        </div>
      </Modal>
      <Modal open={!!selected} title={selected?.reference ?? ''} onClose={() => setSelected(null)} side>
        {selected ? (
          <div className="flex flex-col gap-6">
            <div>
              <p className="font-display text-3xl font-semibold">{naira(selected.amount)}</p>
              <div className="mt-2"><Badge status={selected.status} /></div>
            </div>
            <DetailRows
              rows={[
                ['Beneficiary', selected.beneficiary],
                ['Bank', selected.bank],
                ['Account', selected.account],
                ['Narration', selected.narration],
                ['Fee', naira(selected.fee)],
                ['Date', dateTime(selected.createdAt)],
                ['Payout ID', <span key="id" className="font-mono text-xs">{selected.id}</span>],
              ]}
            />
            {selected.status === 'reversed' ? (
              <p className="rounded-lg bg-info-bg p-3 text-sm text-info-ink">The receiving bank returned this transfer. {naira(selected.amount + selected.fee)} was added back to your balance.</p>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </>
  );
}
