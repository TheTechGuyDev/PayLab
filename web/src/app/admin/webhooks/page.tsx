'use client';

import { useState } from 'react';
import { Badge, DataTable, Notice, PageHeader, type Column } from '@/components/ui';
import { webhookHealth } from '@/lib/mock-admin';
import { number, percent } from '@/lib/format';

type Row = (typeof webhookHealth)[number] & { id: string };

export default function WebhooksHealthPage() {
  const [replayed, setReplayed] = useState<string | null>(null);
  const columns: Column<Row>[] = [
    { key: 'merchant', header: 'Merchant', render: (w) => (
      <div>
        <div>{w.merchant}</div>
        <div className="font-mono text-xs text-ink-soft">{w.endpoint}</div>
      </div>
    ) },
    { key: 'sent', header: 'Delivered, 24h', render: (w) => number(w.delivered24h), align: 'right' },
    { key: 'rate', header: 'First try', render: (w) => <Badge status={w.firstTryRate < 90 ? 'failed' : 'successful'}>{percent(w.firstTryRate)}</Badge> },
    { key: 'retry', header: 'Retrying', render: (w) => w.retrying, align: 'right' },
    { key: 'err', header: 'Last error', render: (w) => <span className="text-ink-soft">{w.lastError ?? '-'}</span> },
    { key: 'act', header: '', render: (w) => (w.retrying ? <button type="button" className="btn-secondary btn-sm" onClick={() => setReplayed(w.merchant)}>Replay</button> : null) },
  ];
  return (
    <>
      <PageHeader title="Webhooks health" description="Delivery to each merchant's endpoint. Failed deliveries retry with backoff for 3 days." />
      {replayed ? <Notice kind="good">Queued replay of failed events for {replayed} (simulated).</Notice> : null}
      <section className="card overflow-hidden">
        <DataTable columns={columns} rows={webhookHealth.map((w) => ({ ...w, id: w.merchant }))} />
      </section>
    </>
  );
}
