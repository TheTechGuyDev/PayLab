'use client';

import { useState } from 'react';
import { Badge, DataTable, Field, Modal, Notice, PageHeader, type Column } from '@/components/ui';
import { TransactionDrawer } from '@/components/transaction-drawer';
import { refunds, transactions, type Refund, type Transaction } from '@/lib/mock-merchant';
import { dateTime, naira } from '@/lib/format';

const columns: Column<Refund>[] = [
  { key: 'ref', header: 'Payment', render: (r) => <span className="font-mono text-[13px]">{r.transactionRef}</span> },
  { key: 'customer', header: 'Customer', render: (r) => r.customer },
  { key: 'reason', header: 'Reason', render: (r) => <span className="text-ink-soft">{r.reason}</span> },
  { key: 'amount', header: 'Amount', render: (r) => naira(r.amount), align: 'right' },
  { key: 'status', header: 'Status', render: (r) => <Badge status={r.status} /> },
  { key: 'date', header: 'Date', render: (r) => <span className="text-ink-soft">{dateTime(r.createdAt)}</span> },
];

export default function RefundsPage() {
  const [find, setFind] = useState(false);
  const [ref, setRef] = useState('');
  const [error, setError] = useState('');
  const [tx, setTx] = useState<Transaction | null>(null);

  return (
    <>
      <PageHeader
        title="Refunds"
        description="Send money back to a customer for a successful payment. Refunds come out of your available balance."
        actions={
          <button type="button" className="btn-primary" onClick={() => setFind(true)}>
            New refund
          </button>
        }
      />
      <section className="card overflow-hidden">
        <DataTable columns={columns} rows={refunds} empty="No refunds yet." />
      </section>
      <Modal open={find} title="Find the payment to refund" onClose={() => setFind(false)}>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            const match = transactions.find((t) => t.reference.toLowerCase() === ref.trim().toLowerCase());
            if (!match) return setError('No payment with that reference. Try one from Transactions, like ADS-20931.');
            if (match.status !== 'successful') return setError(`Only successful payments can be refunded. This one is ${match.status}.`);
            setError('');
            setFind(false);
            setTx(match);
          }}
        >
          <Field label="Payment reference">
            <input className="input font-mono" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="ADS-20931" required />
          </Field>
          {error ? <Notice kind="bad">{error}</Notice> : null}
          <button type="submit" className="btn-primary">
            Find payment
          </button>
        </form>
      </Modal>
      <TransactionDrawer tx={tx} onClose={() => setTx(null)} />
    </>
  );
}
