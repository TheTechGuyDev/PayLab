'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Badge, PageHeader } from '@/components/ui';
import { Icon } from '@/components/icons';
import { DemoBanner, LoadState, useSession } from '@/components/merchant-session';
import { PaymentLinkModal, paymentLinkUrl } from '@/components/merchant-modals';
import { mutate, useApi } from '@/lib/use-api';
import { errorText } from '@/lib/api';
import type { Page, PaymentLink } from '@/lib/types';
import { naira, number } from '@/lib/format';

export default function PaymentLinksPage() {
  const { base } = useSession();
  const links = useApi<Page<PaymentLink>>(`${base}/payment-links`);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function toggle(l: PaymentLink) {
    setError(null);
    try {
      await mutate(`${base}/payment-links/${l.id}`, { active: !l.active }, { ...l, active: !l.active }, 'PATCH');
      links.reload();
    } catch (e) {
      setError(errorText(e));
    }
  }

  const rows = links.data?.data ?? [];
  return (
    <>
      <PageHeader
        title="Payment links"
        description="Share a link on WhatsApp, Instagram or email. No website or code needed."
        actions={<button type="button" className="btn-primary" onClick={() => setOpen(true)}><Icon name="plus" size={16} />Create payment link</button>}
      />
      <DemoBanner />
      {error ? <p className="rounded-lg bg-bad-bg px-4 py-3 text-sm text-bad-ink">{error}</p> : null}
      <LoadState loading={links.loading} error={links.error} empty={rows.length === 0 && 'No payment links yet. Create one to start collecting.'} onRetry={links.reload}>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((l) => (
            <article key={l.id} className="card flex flex-col gap-4 p-5">
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-semibold">{l.name}</h2>
                <Badge status={l.active ? 'active' : 'inactive'} />
              </div>
              <p className="font-display text-2xl font-semibold">{l.amount ? naira(l.amount) : 'Customer sets amount'}</p>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div><dt className="text-ink-soft">Payments</dt><dd className="font-medium">{number(l.payments)}</dd></div>
                <div><dt className="text-ink-soft">Collected</dt><dd className="font-medium">{naira(l.collected, { compact: true })}</dd></div>
              </dl>
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/pay/?link=${l.slug}`} className="btn-secondary btn-sm">Open page</Link>
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  onClick={() => {
                    navigator.clipboard?.writeText(paymentLinkUrl(l.slug));
                    setCopied(l.id);
                    setTimeout(() => setCopied(null), 1500);
                  }}
                >
                  <Icon name={copied === l.id ? 'check' : 'copy'} size={14} />
                  {copied === l.id ? 'Copied' : 'Copy link'}
                </button>
                <button type="button" className="btn-secondary btn-sm" onClick={() => toggle(l)}>
                  {l.active ? 'Turn off' : 'Turn on'}
                </button>
              </div>
            </article>
          ))}
        </div>
      </LoadState>
      <PaymentLinkModal open={open} onClose={() => setOpen(false)} onDone={links.reload} />
    </>
  );
}
