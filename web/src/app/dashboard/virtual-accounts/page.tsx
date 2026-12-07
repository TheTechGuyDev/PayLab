'use client';

import { useState } from 'react';
import { Badge, PageHeader, type Column } from '@/components/ui';
import { TestBanner } from '@/components/shell';
import { Icon } from '@/components/icons';
import { DemoBanner, useSession } from '@/components/merchant-session';
import { PagedTable } from '@/components/list';
import { VirtualAccountModal } from '@/components/merchant-modals';
import { usePaged } from '@/lib/use-api';
import type { VirtualAccount } from '@/lib/types';
import { dateOnly, naira } from '@/lib/format';

const columns: Column<VirtualAccount>[] = [
  { key: 'number', header: 'Account number', render: (v) => <span className="font-mono">{v.account_number}</span> },
  { key: 'name', header: 'Account name', render: (v) => v.account_name },
  { key: 'bank', header: 'Bank', render: (v) => v.bank_name },
  { key: 'type', header: 'Type', render: (v) => <Badge status={v.type} /> },
  { key: 'received', header: 'Received', render: (v) => naira(v.total_received), align: 'right' },
  { key: 'status', header: 'Status', render: (v) => <Badge status={v.status} /> },
  { key: 'created', header: 'Created', render: (v) => <span className="text-ink-soft">{dateOnly(v.created_at)}</span> },
];

export default function VirtualAccountsPage() {
  const { base } = useSession();
  const [open, setOpen] = useState(false);
  const list = usePaged<VirtualAccount>(`${base}/virtual-accounts?limit=25`);

  return (
    <>
      <PageHeader
        title="Virtual accounts"
        description="Account numbers your customers or users can transfer to. Every credit is matched to them automatically."
        actions={<button type="button" className="btn-primary" onClick={() => setOpen(true)}><Icon name="plus" size={16} />New virtual account</button>}
      />
      <DemoBanner />
      <TestBanner />
      <div className="grid gap-4 md:grid-cols-3">
        <div className="card p-5 text-sm">
          <h2 className="font-semibold">Static</h2>
          <p className="mt-1 text-ink-soft">One permanent number per customer. Best for wallets, school fees and repeat buyers. Fee: 1%, capped at ₦250.</p>
        </div>
        <div className="card p-5 text-sm">
          <h2 className="font-semibold">Dynamic</h2>
          <p className="mt-1 text-ink-soft">A new number per payment that expires. Created automatically for every checkout payment.</p>
        </div>
        <div className="card p-5 text-sm">
          <h2 className="font-semibold">What it is</h2>
          <p className="mt-1 text-ink-soft">A collection number from our partner bank, not a separate bank account. Funds sit in the pooled account until settlement.</p>
        </div>
      </div>
      <section className="card overflow-hidden">
        <PagedTable list={list} columns={columns} empty="No virtual accounts yet." />
      </section>
      <VirtualAccountModal open={open} onClose={() => setOpen(false)} onDone={list.reload} />
    </>
  );
}
