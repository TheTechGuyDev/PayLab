'use client';

import { useState } from 'react';
import { Badge, DataTable, Notice, PageHeader, type Column } from '@/components/ui';
import { LoadState } from '@/components/merchant-session';
import { mutate, useApi } from '@/lib/use-api';
import { errorText } from '@/lib/api';
import { number, percent } from '@/lib/format';

interface Row { id: string; url: string; mode: string; active: boolean; merchant: string; sent_24h: number; first_try_24h: number; retrying: number; last_error: string | null }

export default function WebhooksHealthPage() {
  const { data, loading, error, reload } = useApi<{ data: Row[] }>('/admin/webhooks');
  const [msg, setMsg] = useState<{ kind: 'good' | 'bad'; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const replay = async (w: Row) => {
    setBusy(w.id);
    setMsg(null);
    try {
      const r = await mutate<{ queued: number }>(`/admin/webhooks/${w.id}/replay`, {}, { queued: w.retrying });
      setMsg({ kind: 'good', text: `Queued ${r.queued} event${r.queued === 1 ? '' : 's'} for ${w.merchant}. They go out within a few seconds.` });
      reload();
    } catch (e) {
      setMsg({ kind: 'bad', text: errorText(e) });
    } finally {
      setBusy(null);
    }
  };

  const columns: Column<Row>[] = [
    { key: 'merchant', header: 'Merchant', render: (w) => (
      <div>
        <div>{w.merchant} {w.mode === 'test' ? <span className="text-xs text-ink-soft">(test)</span> : null}</div>
        <div className="font-mono text-xs text-ink-soft">{w.url}</div>
      </div>
    ) },
    { key: 'sent', header: 'Sent, 24h', render: (w) => number(w.sent_24h), align: 'right' },
    { key: 'rate', header: 'First try', render: (w) => {
      if (!w.sent_24h) return <span className="text-ink-soft">-</span>;
      const rate = (w.first_try_24h / w.sent_24h) * 100;
      return <Badge status={rate < 90 ? 'failed' : 'delivered'}>{percent(rate)}</Badge>;
    } },
    { key: 'retry', header: 'Retrying', render: (w) => w.retrying, align: 'right' },
    { key: 'err', header: 'Last error', render: (w) => <span className="whitespace-normal text-ink-soft">{w.last_error ?? '-'}</span> },
    { key: 'act', header: '', render: (w) => (
      <button type="button" className="btn-secondary btn-sm" disabled={busy === w.id} onClick={() => replay(w)}>Resend failed</button>
    ) },
  ];

  return (
    <>
      <PageHeader title="Webhooks health" description="Delivery to each merchant's endpoint. Failed deliveries retry with backoff for about a day before giving up." />
      {msg ? <Notice kind={msg.kind}>{msg.text}</Notice> : null}
      <section className="card overflow-hidden">
        <LoadState loading={loading} error={error} empty={!data?.data.length && 'No merchant has added a webhook endpoint yet.'} onRetry={reload}>
          <DataTable columns={columns} rows={data?.data ?? []} />
        </LoadState>
      </section>
    </>
  );
}
