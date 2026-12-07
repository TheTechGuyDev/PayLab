'use client';

import { useState } from 'react';
import { Badge, DetailRows, Modal, PageHeader, StatCard, type Column } from '@/components/ui';
import { TestBanner } from '@/components/shell';
import { Icon } from '@/components/icons';
import { DemoBanner, useSession } from '@/components/merchant-session';
import { PagedTable } from '@/components/list';
import { PayoutModal } from '@/components/merchant-modals';
import { useApi, usePaged } from '@/lib/use-api';
import type { Payout, Summary } from '@/lib/types';
import { dateTime, naira } from '@/lib/format';

const purpose: Record<Payout['purpose'], string> = { transfer: 'Payout', refund: 'Refund', settlement: 'Settlement', split: 'Marketplace split' };

const columns: Column<Payout>[] = [
  { key: 'ref', header: 'Reference', render: (p) => <span className="font-mono text-[13px]">{p.reference}</span> },
  { key: 'to', header: 'Recipient', render: (p) => (
    <div>
      <div>{p.recipient.account_name}</div>
      <div className="text-xs text-ink-soft">{p.recipient.account_number}</div>
    </div>
  ) },
  { key: 'type', header: 'Type', render: (p) => <span className="text-ink-soft">{purpose[p.purpose]}</span> },
  { key: 'amount', header: 'Amount', render: (p) => naira(p.amount), align: 'right' },
  { key: 'status', header: 'Status', render: (p) => <Badge status={p.status} /> },
  { key: 'date', header: 'Date', render: (p) => <span className="text-ink-soft">{dateTime(p.created_at)}</span> },
];

export default function PayoutsPage() {
  const { base } = useSession();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Payout | null>(null);
  const list = usePaged<Payout>(`${base}/payouts?limit=25`);
  const summary = useApi<Summary>(`${base}/summary`);
  const reload = () => {
    list.reload();
    summary.reload();
  };

  return (
    <>
      <PageHeader
        title="Payouts"
        description="Send money from your PayLab balance to any Nigerian bank account: vendors, staff, sellers or riders."
        actions={<button type="button" className="btn-primary" onClick={() => setOpen(true)}><Icon name="send" size={16} />Send payout</button>}
      />
      <DemoBanner />
      <TestBanner />
      <section className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Available to pay out" value={summary.data ? naira(summary.data.balances.available) : '...'} />
        <StatCard label="Pending settlement" value={summary.data ? naira(summary.data.balances.pending) : '...'} note="Moves to available at 5:00 pm" />
        <StatCard label="Bulk payouts" value="API" note="POST /v1/payouts/bulk, up to 1,000 at once" />
      </section>
      <section className="card overflow-hidden">
        <PagedTable list={list} columns={columns} onRowClick={setSelected} empty="No payouts yet." />
      </section>

      <PayoutModal open={open} onClose={() => setOpen(false)} onDone={reload} />
      <Modal open={!!selected} title={selected?.reference ?? ''} onClose={() => setSelected(null)} side>
        {selected ? (
          <div className="flex flex-col gap-6">
            <div>
              <p className="font-display text-3xl font-semibold">{naira(selected.amount)}</p>
              <div className="mt-2"><Badge status={selected.status} /></div>
            </div>
            <DetailRows
              rows={[
                ['Recipient', selected.recipient.account_name],
                ['Account', `${selected.recipient.account_number} (bank ${selected.recipient.bank_code})`],
                ['Type', purpose[selected.purpose]],
                ['Narration', selected.narration ?? '-'],
                ['Fee', naira(selected.fee)],
                ['Sent', dateTime(selected.created_at)],
                ['Completed', selected.completed_at ? dateTime(selected.completed_at) : '-'],
                ['Payout ID', <span key="id" className="font-mono text-xs">{selected.id}</span>],
              ]}
            />
            {selected.status === 'reversed' || selected.status === 'failed' ? (
              <p className="rounded-lg bg-info-bg p-3 text-sm text-info-ink">The bank {selected.status === 'reversed' ? 'returned' : 'declined'} this transfer. {naira(selected.amount + selected.fee)} went back to your balance.</p>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </>
  );
}
