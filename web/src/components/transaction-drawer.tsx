'use client';

import { useState } from 'react';
import { Badge, DetailRows, Modal } from './ui';
import { RefundModal } from './merchant-modals';
import type { Transaction } from '@/lib/mock-merchant';
import { dateTime, naira } from '@/lib/format';

export function TransactionDrawer({ tx, onClose }: { tx: Transaction | null; onClose: () => void }) {
  const [refund, setRefund] = useState(false);
  if (!tx) return null;
  const timeline = [
    { label: 'Payment created', done: true },
    { label: 'Customer chose bank transfer', done: true },
    { label: 'Bank credit received', done: tx.status !== 'pending' && tx.status !== 'failed' },
    { label: 'Confirmed with bank status query', done: tx.status === 'successful' || tx.status === 'refunded' },
    { label: 'Webhook payment.succeeded delivered', done: tx.status === 'successful' || tx.status === 'refunded' },
  ];
  return (
    <>
      <Modal open={!!tx && !refund} title={tx.reference} onClose={onClose} side>
        <div className="flex flex-col gap-6">
          <div>
            <p className="font-display text-3xl font-semibold">{naira(tx.amount)}</p>
            <div className="mt-2">
              <Badge status={tx.status} />
            </div>
          </div>
          <DetailRows
            rows={[
              ['Customer', tx.customer.name],
              ['Email', tx.customer.email],
              ['Channel', tx.channel],
              ['Sender bank', tx.senderBank ?? '-'],
              ['PayLab fee', naira(tx.fee)],
              ['You receive', naira(tx.amount - tx.fee)],
              ['Date', dateTime(tx.createdAt)],
              ['Transaction ID', <span key="id" className="font-mono text-xs">{tx.id}</span>],
            ]}
          />
          <div>
            <h3 className="mb-3 text-sm font-semibold">Timeline</h3>
            <ol className="flex flex-col gap-3">
              {timeline.map((s) => (
                <li key={s.label} className="flex items-center gap-3 text-sm">
                  <span className={`h-2.5 w-2.5 rounded-full ${s.done ? 'bg-brand-bright' : 'bg-line'}`} aria-hidden />
                  <span className={s.done ? '' : 'text-ink-soft'}>{s.label}</span>
                </li>
              ))}
            </ol>
          </div>
          {tx.status === 'successful' ? (
            <button type="button" className="btn-secondary" onClick={() => setRefund(true)}>
              Refund this payment
            </button>
          ) : null}
        </div>
      </Modal>
      <RefundModal
        open={refund}
        reference={tx.reference}
        max={tx.amount}
        onClose={() => {
          setRefund(false);
          onClose();
        }}
      />
    </>
  );
}
