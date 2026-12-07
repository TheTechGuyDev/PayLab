'use client';

import { useState } from 'react';
import { Badge, PageHeader, type Column } from '@/components/ui';
import { TestBanner } from '@/components/shell';
import { Icon } from '@/components/icons';
import { DemoBanner, useSession } from '@/components/merchant-session';
import { PagedTable } from '@/components/list';
import { TransactionDrawer } from '@/components/transaction-drawer';
import { usePaged } from '@/lib/use-api';
import type { Payment } from '@/lib/types';
import { dateTime, naira } from '@/lib/format';
import { downloadCsv } from '@/lib/csv';

const channelName: Record<string, string> = { bank_transfer: 'Bank transfer', virtual_account: 'Virtual account', card: 'Card' };

const columns: Column<Payment>[] = [
  { key: 'ref', header: 'Reference', render: (t) => <span className="font-mono text-[13px]">{t.reference}</span> },
  { key: 'customer', header: 'Customer', render: (t) => t.email },
  { key: 'channel', header: 'Channel', render: (t) => (t.channel ? channelName[t.channel] : <span className="text-ink-soft">-</span>) },
  { key: 'amount', header: 'Amount', render: (t) => naira(t.amount), align: 'right' },
  { key: 'fee', header: 'Fee', render: (t) => <span className="text-ink-soft">{naira(t.fee)}</span>, align: 'right' },
  { key: 'status', header: 'Status', render: (t) => <Badge status={t.status} /> },
  { key: 'date', header: 'Date', render: (t) => <span className="text-ink-soft">{dateTime(t.created_at)}</span> },
];

const statuses = [
  ['', 'All statuses'], ['succeeded', 'Succeeded'], ['pending', 'Pending'], ['processing', 'Processing'], ['requires_review', 'Needs review'],
  ['failed', 'Failed'], ['expired', 'Expired'], ['partially_refunded', 'Part refunded'], ['refunded', 'Refunded'],
];

export default function TransactionsPage() {
  const { base } = useSession();
  const [status, setStatus] = useState('');
  const list = usePaged<Payment>(`${base}/payments?limit=25${status ? `&status=${status}` : ''}`);
  const [tx, setTx] = useState<Payment | null>(null);

  return (
    <>
      <PageHeader
        title="Transactions"
        description="Every payment, with its status as confirmed by the bank."
        actions={
          <button
            type="button"
            className="btn-secondary"
            disabled={!list.rows.length}
            onClick={() =>
              downloadCsv(
                'paylab-transactions.csv',
                ['Reference', 'Email', 'Channel', 'Amount (NGN)', 'Fee (NGN)', 'Status', 'Created', 'Paid'],
                list.rows.map((t) => [t.reference, t.email, t.channel ?? '', t.amount / 100, t.fee / 100, t.status, t.created_at, t.paid_at ?? '']),
              )
            }
          >
            <Icon name="download" size={16} />
            Export CSV
          </button>
        }
      />
      <DemoBanner />
      <TestBanner />
      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 px-4 pb-3 pt-4">
          <label className="flex items-center gap-2 text-sm text-ink-soft">
            Status
            <select className="input w-auto pr-8" value={status} onChange={(e) => setStatus(e.target.value)}>
              {statuses.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
        </div>
        <PagedTable list={list} columns={columns} onRowClick={setTx} empty="No payments match." />
      </section>
      <TransactionDrawer tx={tx} onClose={() => setTx(null)} onChanged={list.reload} />
    </>
  );
}
