'use client';

import { useState } from 'react';
import { Badge, DataTable, Notice, PageHeader, Section, type Column } from '@/components/ui';
import { reconRuns, unmatchedItems } from '@/lib/mock-admin';
import { dateOnly, naira, number } from '@/lib/format';

type Run = (typeof reconRuns)[number];
type Item = (typeof unmatchedItems)[number];

const runColumns: Column<Run>[] = [
  { key: 'date', header: 'Statement date', render: (r) => dateOnly(r.date) },
  { key: 'partner', header: 'Partner', render: (r) => r.partner },
  { key: 'matched', header: 'Matched', render: (r) => number(r.matched), align: 'right' },
  { key: 'unmatched', header: 'Unmatched', render: (r) => r.unmatched, align: 'right' },
  { key: 'diff', header: 'Ledger vs bank', render: (r) => <span className={r.difference ? 'text-bad-ink' : ''}>{naira(r.difference)}</span>, align: 'right' },
  { key: 'status', header: 'Status', render: (r) => <Badge status={r.status} /> },
];

export default function ReconciliationPage() {
  const [resolved, setResolved] = useState<Record<string, string>>({});
  const open = unmatchedItems.filter((u) => !resolved[u.id]);

  const itemColumns: Column<Item>[] = [
    { key: 'src', header: 'Found in', render: (u) => u.source },
    { key: 'ref', header: 'Reference', render: (u) => <span className="font-mono text-[13px]">{u.reference}</span> },
    { key: 'amount', header: 'Amount', render: (u) => naira(u.amount), align: 'right' },
    { key: 'note', header: 'Problem', render: (u) => <span className="whitespace-normal text-ink-soft">{u.note}</span> },
    { key: 'act', header: '', render: (u) => (
      <div className="flex gap-2">
        <button type="button" className="btn-secondary btn-sm" onClick={() => setResolved((r) => ({ ...r, [u.id]: 'matched' }))}>Match manually</button>
        <button type="button" className="btn-secondary btn-sm" onClick={() => setResolved((r) => ({ ...r, [u.id]: 'refund' }))}>Refund sender</button>
      </div>
    ) },
  ];

  return (
    <>
      <PageHeader title="Reconciliation" description="Each day PayLab matches the partner bank's statement against our ledger. Settlement waits until the difference is zero." />
      {open.length ? (
        <Notice kind="warn">{open.length} unmatched items from yesterday. Settlement for affected merchants is on hold.</Notice>
      ) : (
        <Notice kind="good">All items matched. Settlement can run.</Notice>
      )}
      <Section title="Unmatched items" flush>
        <DataTable columns={itemColumns} rows={open} empty="Nothing left to match." />
      </Section>
      <Section title="Daily runs" flush>
        <DataTable columns={runColumns} rows={reconRuns} />
      </Section>
    </>
  );
}
