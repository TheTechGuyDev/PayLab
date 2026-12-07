'use client';

import { useState } from 'react';
import { Badge, DetailRows, Modal } from './ui';
import { RefundModal } from './merchant-modals';
import type { Payment } from '@/lib/types';
import { dateTime, naira } from '@/lib/format';

const channelName: Record<string, string> = { bank_transfer: 'Bank transfer', virtual_account: 'Virtual account', card: 'Card' };

export function TransactionDrawer({ tx, onClose, onChanged }: { tx: Payment | null; onClose: () => void; onChanged?: () => void }) {
  const [refund, setRefund] = useState(false);
  if (!tx) return null;
  const paid = !!tx.paid_at;
  const timeline = [
    { label: 'Payment created', done: true },
    { label: 'Money received from the bank', done: paid || tx.status === 'requires_review' },
    { label: 'Confirmed and recorded in the ledger', done: paid },
    { label: 'payment.succeeded webhook sent', done: paid },
  ];
  const refundable = (tx.amount_received ?? 0) - tx.refunded_amount;
  return (
    <>
      <Modal open={!refund} title={tx.reference} onClose={onClose} side>
        <div className="flex flex-col gap-6">
          <div>
            <p className="font-display text-3xl font-semibold">{naira(tx.amount)}</p>
            <div className="mt-2"><Badge status={tx.status} /></div>
          </div>
          <DetailRows
            rows={[
              ['Customer', tx.email],
              ['Channel', tx.channel ? channelName[tx.channel] : 'Not paid yet'],
              ['Received', tx.amount_received === null ? '-' : naira(tx.amount_received)],
              ['PayLab fee', naira(tx.fee)],
              ['You receive', tx.amount_received === null ? '-' : naira(tx.amount_received - tx.fee)],
              ...(tx.refunded_amount ? ([['Refunded', naira(tx.refunded_amount)]] as [string, string][]) : []),
              ...(tx.failure_reason ? ([['Reason', tx.failure_reason.replace(/_/g, ' ')]] as [string, string][]) : []),
              ['Created', dateTime(tx.created_at)],
              ['Payment ID', <span key="id" className="font-mono text-xs">{tx.id}</span>],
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
          {(tx.status === 'succeeded' || tx.status === 'partially_refunded') && refundable > 0 ? (
            <button type="button" className="btn-secondary" onClick={() => setRefund(true)}>Refund this payment</button>
          ) : null}
        </div>
      </Modal>
      <RefundModal
        open={refund}
        payment={tx.id}
        max={refundable}
        onDone={onChanged}
        onClose={() => {
          setRefund(false);
          onClose();
        }}
      />
    </>
  );
}
