'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Badge, PageHeader } from '@/components/ui';
import { Icon } from '@/components/icons';
import { PaymentLinkModal } from '@/components/merchant-modals';
import { paymentLinks } from '@/lib/mock-merchant';
import { naira, number } from '@/lib/format';

export default function PaymentLinksPage() {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  return (
    <>
      <PageHeader
        title="Payment links"
        description="Share a link on WhatsApp, Instagram or email. No website or code needed."
        actions={
          <button type="button" className="btn-primary" onClick={() => setOpen(true)}>
            <Icon name="plus" size={16} />
            Create payment link
          </button>
        }
      />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {paymentLinks.map((l) => {
          const url = `https://pay.paylab.example/${l.slug}`;
          return (
            <article key={l.id} className="card flex flex-col gap-4 p-5">
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-semibold">{l.name}</h2>
                <Badge status={l.active ? 'active' : 'inactive'} />
              </div>
              <p className="font-display text-2xl font-semibold">{l.amount ? naira(l.amount) : 'Customer sets amount'}</p>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-ink-soft">Payments</dt>
                  <dd className="font-medium">{number(l.payments)}</dd>
                </div>
                <div>
                  <dt className="text-ink-soft">Collected</dt>
                  <dd className="font-medium">{naira(l.collected, { compact: true })}</dd>
                </div>
              </dl>
              <Link href={`/pay/?link=${l.slug}`} className="text-sm font-medium text-brand hover:underline">
                Open payment page
              </Link>
              <div className="flex items-center gap-2">
                <code className="flex h-9 flex-1 items-center overflow-hidden text-ellipsis whitespace-nowrap rounded-lg bg-canvas px-3 font-mono text-xs">{url}</code>
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  onClick={() => {
                    navigator.clipboard?.writeText(url);
                    setCopied(l.id);
                    setTimeout(() => setCopied(null), 1500);
                  }}
                >
                  <Icon name={copied === l.id ? 'check' : 'copy'} size={14} />
                  {copied === l.id ? 'Copied' : 'Copy'}
                </button>
              </div>
            </article>
          );
        })}
      </div>
      <PaymentLinkModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
