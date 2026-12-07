'use client';

import { Badge, Notice, PageHeader } from '@/components/ui';
import { partners } from '@/lib/mock-admin';
import { number, percent } from '@/lib/format';

export default function PartnersPage() {
  return (
    <>
      <PageHeader title="Bank partners" description="Licensed institutions that hold and move the money. PayLab routes each request to the healthiest partner." />
      <Notice kind="info">Sample data. This screen goes live once PayLab has a licensed bank partner and real KYC checks.</Notice>
      <Notice kind="info">All partners are simulated adapters until a partner bank agreement and CBN authorisation are in place.</Notice>
      <div className="grid gap-4 lg:grid-cols-3">
        {partners.map((p) => (
          <article key={p.id} className="card flex flex-col gap-4 p-5">
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-semibold">{p.name}</h2>
              <Badge status={p.status}>{p.status === 'degraded' ? 'Slow' : 'Healthy'}</Badge>
            </div>
            <div className="flex flex-wrap gap-2">
              {p.services.map((s) => (
                <span key={s} className="rounded-full bg-canvas px-2.5 py-1 text-xs">{s}</span>
              ))}
            </div>
            <dl className="grid grid-cols-3 gap-3 text-sm">
              <div><dt className="text-ink-soft">Median</dt><dd className="font-medium">{number(p.latencyMs)} ms</dd></div>
              <div><dt className="text-ink-soft">Success</dt><dd className="font-medium">{percent(p.successRate)}</dd></div>
              <div><dt className="text-ink-soft">Traffic</dt><dd className="font-medium">{p.share}%</dd></div>
            </dl>
            <div>
              <div className="h-2 overflow-hidden rounded-full bg-canvas" role="img" aria-label={`${p.share}% of traffic`}>
                <div className="h-full rounded-full bg-brand-bright" style={{ width: `${p.share}%` }} />
              </div>
            </div>
            <p className="text-xs text-ink-soft">Mode: {p.mode}</p>
            <div className="flex gap-3">
              <button type="button" className="btn-secondary btn-sm">Drain traffic</button>
              <button type="button" className="btn-secondary btn-sm">Run health check</button>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
