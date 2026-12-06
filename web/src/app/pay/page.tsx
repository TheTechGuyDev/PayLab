'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Logo } from '@/components/icons';
import { Field } from '@/components/ui';
import { business, paymentLinks } from '@/lib/mock-merchant';
import { naira } from '@/lib/format';

function PaymentLink() {
  const params = useSearchParams();
  const router = useRouter();
  const slug = params.get('link') ?? paymentLinks[0].slug;
  const link = paymentLinks.find((l) => l.slug === slug);
  const [amount, setAmount] = useState('');

  if (!link || !link.active) {
    return (
      <div className="card w-full max-w-md p-8 text-center">
        <h1 className="text-lg font-semibold">This payment link is not available</h1>
        <p className="mt-2 text-sm text-ink-soft">It may have been turned off by the business. Contact them for a new link.</p>
      </div>
    );
  }

  return (
    <form
      className="card w-full max-w-md overflow-hidden"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const kobo = link.amount ?? Math.round(Number(amount) * 100);
        const q = new URLSearchParams({
          amount: String(kobo),
          email: String(data.get('email')),
          merchant: business.name,
          reference: `PL-${link.slug.toUpperCase().slice(0, 6)}-${Date.now().toString().slice(-6)}`,
        });
        router.push(`/checkout/?${q.toString()}`);
      }}
    >
      <div className="border-b border-line bg-side p-6 text-white">
        <p className="text-sm text-[#AAB4C2]">{business.name}</p>
        <h1 className="mt-1 font-display text-2xl font-semibold">{link.name}</h1>
        {link.amount ? <p className="mt-3 font-display text-3xl font-semibold">{naira(link.amount)}</p> : null}
      </div>
      <div className="flex flex-col gap-4 p-6">
        {!link.amount ? (
          <Field label="Amount (₦)">
            <input className="input" type="number" min={100} required value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
        ) : null}
        <Field label="Full name">
          <input name="name" className="input" required autoComplete="name" />
        </Field>
        <Field label="Email" hint="Your receipt goes here.">
          <input name="email" className="input" type="email" required autoComplete="email" />
        </Field>
        <Field label="Phone (optional)">
          <input name="phone" className="input" type="tel" autoComplete="tel" />
        </Field>
        <button type="submit" className="btn-primary">
          Continue to payment
        </button>
      </div>
    </form>
  );
}

export default function PayPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-canvas px-4 py-10">
      <span className="rounded-full bg-warn-bg px-3 py-1 text-xs font-medium text-warn-ink">Test mode: no real money moves</span>
      <Suspense fallback={<div className="card h-96 w-full max-w-md" />}>
        <PaymentLink />
      </Suspense>
      <span className="flex items-center gap-2 text-xs text-ink-soft">
        Secured by <Logo />
      </span>
    </div>
  );
}
