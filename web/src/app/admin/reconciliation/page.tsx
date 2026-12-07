'use client';

import Link from 'next/link';
import { useState } from 'react';
import { DataTable, Notice, PageHeader, Section, type Column } from '@/components/ui';
import { LoadState } from '@/components/merchant-session';
import { mutate, useApi } from '@/lib/use-api';
import { errorText } from '@/lib/api';
import { dateTime, naira } from '@/lib/format';
import type { Payment } from '@/lib/types';

const REASON: Record<string, string> = {
  amount_mismatch: 'Customer sent a different amount',
  overpaid: 'Customer sent more than asked',
  underpaid: 'Customer sent less than asked',
  late_payment: 'Money arrived after the account expired',
  name_mismatch: 'Sender name does not match',
};

export default function ReconciliationPage() {
  const reviews = useApi<{ data: Payment[] }>('/admin/reviews?mode=test');
  const ledger = useApi<{ balanced: boolean; mismatches: unknown[] }>('/admin/ledger?mode=test');
  const [done, setDone] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const decide = async (p: Payment, action: 'accept' | 'refund') => {
    setBusy(p.id);
    setError(null);
    try {
      await mutate(`/admin/reviews/${p.id}`, { action }, { ...p, status: action === 'accept' ? 'succeeded' : 'failed' });
      setDone((d) => ({ ...d, [p.id]: action === 'accept' ? 'Credited to merchant' : 'Returned to sender' }));
      ledger.reload();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(null);
    }
  };

  const columns: Column<Payment>[] = [
    { key: 'ref', header: 'Payment', render: (p) => (
      <div>
        <div className="font-mono text-[13px]">{p.reference}</div>
        <div className="text-xs text-ink-soft">{p.merchant ?? ''}</div>
      </div>
    ) },
    { key: 'expected', header: 'Expected', render: (p) => naira(p.amount), align: 'right' },
    { key: 'got', header: 'Received', render: (p) => naira(p.amount_received ?? 0), align: 'right' },
    { key: 'why', header: 'Problem', render: (p) => <span className="whitespace-normal text-ink-soft">{REASON[p.failure_reason ?? ''] ?? p.failure_reason ?? 'Needs a look'}</span> },
    { key: 'when', header: 'Held since', render: (p) => <span className="text-ink-soft">{dateTime(p.created_at)}</span> },
    { key: 'act', header: '', render: (p) =>
      done[p.id] ? (
        <span className="text-sm text-good-ink">{done[p.id]}</span>
      ) : (
        <div className="flex gap-2">
          <button type="button" className="btn-secondary btn-sm" disabled={busy === p.id} onClick={() => decide(p, 'accept')}>Accept</button>
          <button type="button" className="btn-secondary btn-sm" disabled={busy === p.id} onClick={() => decide(p, 'refund')}>Refund sender</button>
        </div>
      ),
    },
  ];

  const open = (reviews.data?.data ?? []).filter((p) => !done[p.id]).length;

  return (
    <>
      <PageHeader
        title="Reviews and reconciliation"
        description="Money that arrived but did not match a payment is held in the merchant's reserve. Accept it to credit the merchant (normal fee applies) or send it back."
      />
      <LoadState loading={ledger.loading} error={ledger.error} onRetry={ledger.reload}>
        {ledger.data?.balanced ? (
          <Notice kind="good">The ledger balances. Every naira at the partner bank is accounted for.</Notice>
        ) : (
          <Notice kind="bad">
            The ledger does not balance ({ledger.data?.mismatches.length ?? 0} account mismatches). Settlement should wait.{' '}
            <Link href="/admin/ledger/" className="font-medium underline">Open the ledger</Link>
          </Notice>
        )}
      </LoadState>
      {error ? <Notice kind="bad">{error}</Notice> : null}
      <Section title={open ? `Held payments (${open})` : 'Held payments'} flush>
        <LoadState loading={reviews.loading} error={reviews.error} empty={!reviews.data?.data.length && 'Nothing waiting for review.'} onRetry={reviews.reload}>
          <DataTable columns={columns} rows={reviews.data?.data ?? []} />
        </LoadState>
      </Section>
    </>
  );
}
