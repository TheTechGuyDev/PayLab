'use client';

import { useState } from 'react';
import { Badge, Field, Modal, Notice, PageHeader, type Column } from '@/components/ui';
import { DemoBanner, useSession } from '@/components/merchant-session';
import { PagedTable } from '@/components/list';
import { TransactionDrawer } from '@/components/transaction-drawer';
import { usePaged } from '@/lib/use-api';
import { api, errorText, session } from '@/lib/api';
import { demoPayments } from '@/lib/demo';
import type { Payment, Refund } from '@/lib/types';
import { dateTime, naira } from '@/lib/format';

const columns: Column<Refund>[] = [
  { key: 'payment', header: 'Payment', render: (r) => <span className="font-mono text-[13px]">{r.payment}</span> },
  { key: 'reason', header: 'Reason', render: (r) => <span className="text-ink-soft">{r.reason ?? '-'}</span> },
  { key: 'amount', header: 'Amount', render: (r) => naira(r.amount), align: 'right' },
  { key: 'status', header: 'Status', render: (r) => <Badge status={r.status} /> },
  { key: 'date', header: 'Date', render: (r) => <span className="text-ink-soft">{dateTime(r.created_at)}</span> },
];

export default function RefundsPage() {
  const { base } = useSession();
  const list = usePaged<Refund>(`${base}/refunds?limit=25`);
  const [find, setFind] = useState(false);
  const [ref, setRef] = useState('');
  const [error, setError] = useState('');
  const [tx, setTx] = useState<Payment | null>(null);

  async function lookup(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      let p: Payment | undefined;
      if (session.isDemo()) p = demoPayments.find((d) => d.reference.toLowerCase() === ref.trim().toLowerCase());
      else {
        const page = await api<{ data: Payment[] }>(`${base}/payments?limit=100`);
        p = page.data.find((d) => d.reference === ref.trim() || d.id === ref.trim());
      }
      if (!p) return setError('No payment with that reference in your last 100 payments. Open it from Transactions instead.');
      if (!['succeeded', 'partially_refunded'].includes(p.status)) return setError(`Only succeeded payments can be refunded. This one is ${p.status.replace(/_/g, ' ')}.`);
      setFind(false);
      setTx(p);
    } catch (err) {
      setError(errorText(err));
    }
  }

  return (
    <>
      <PageHeader
        title="Refunds"
        description="Send money back to a customer for a succeeded payment. Refunds come out of your pending balance first, then available."
        actions={<button type="button" className="btn-primary" onClick={() => setFind(true)}>New refund</button>}
      />
      <DemoBanner />
      <section className="card overflow-hidden">
        <PagedTable list={list} columns={columns} empty="No refunds yet." />
      </section>
      <Modal open={find} title="Find the payment to refund" onClose={() => setFind(false)}>
        <form className="flex flex-col gap-4" onSubmit={lookup}>
          <Field label="Payment reference or ID">
            <input className="input font-mono" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="order_1001" required />
          </Field>
          {error ? <Notice kind="bad">{error}</Notice> : null}
          <button type="submit" className="btn-primary">Find payment</button>
        </form>
      </Modal>
      <TransactionDrawer tx={tx} onClose={() => setTx(null)} onChanged={list.reload} />
    </>
  );
}
