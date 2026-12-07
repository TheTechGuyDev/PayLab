'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Logo } from '@/components/icons';
import { Field, Notice } from '@/components/ui';
import { api, errorText } from '@/lib/api';
import { naira } from '@/lib/format';

interface LinkView {
  slug: string;
  name: string;
  description: string | null;
  amount: number | null;
  active: boolean;
  merchant: string;
  mode: 'test' | 'live';
}

function PaymentLink() {
  const params = useSearchParams();
  const router = useRouter();
  const slug = params.get('link');
  const [link, setLink] = useState<LinkView | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!slug) {
      setLoadError('This link is missing its code. Ask the business for the full link.');
      return;
    }
    api<LinkView>(`/checkout/links/${encodeURIComponent(slug)}`, { auth: false }).then(setLink).catch((e) => setLoadError(errorText(e)));
  }, [slug]);

  if (loadError || (link && !link.active)) {
    return (
      <div className="card w-full max-w-md p-8 text-center">
        <h1 className="text-lg font-semibold">This payment link is not available</h1>
        <p className="mt-2 text-sm text-ink-soft">{loadError ?? 'It has been turned off by the business. Contact them for a new link.'}</p>
      </div>
    );
  }
  if (!link) return <div className="card h-96 w-full max-w-md" aria-busy="true" />;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const body = { email: f.get('email'), name: f.get('name') || undefined, amount: link!.amount ? undefined : Math.round(Number(f.get('amount')) * 100) };
      const r = await api<{ payment: string }>(`/checkout/links/${link!.slug}/pay`, { method: 'POST', auth: false, body });
      router.push(`/checkout/?payment=${r.payment}`);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <form className="card w-full max-w-md overflow-hidden" onSubmit={submit}>
      <div className="border-b border-line bg-side p-6 text-white">
        <p className="text-sm text-[#AAB4C2]">{link.merchant}</p>
        <h1 className="mt-1 font-display text-2xl font-semibold">{link.name}</h1>
        {link.description ? <p className="mt-2 text-sm text-[#C9D1DC]">{link.description}</p> : null}
        {link.amount ? <p className="mt-3 font-display text-3xl font-semibold">{naira(link.amount)}</p> : null}
      </div>
      <div className="flex flex-col gap-4 p-6">
        {link.mode === 'test' ? <p className="rounded-full bg-warn-bg px-3 py-1 text-center text-xs font-medium text-warn-ink">Test mode: no real money moves</p> : null}
        {!link.amount ? <Field label="Amount (₦)"><input name="amount" className="input" type="number" min={100} step="0.01" required /></Field> : null}
        <Field label="Full name"><input name="name" className="input" autoComplete="name" /></Field>
        <Field label="Email" hint="Your receipt goes here."><input name="email" className="input" type="email" required autoComplete="email" /></Field>
        {error ? <Notice kind="bad">{error}</Notice> : null}
        <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'Opening checkout' : 'Continue to payment'}</button>
      </div>
    </form>
  );
}

export default function PayPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-canvas px-4 py-10">
      <Suspense fallback={<div className="card h-96 w-full max-w-md" />}>
        <PaymentLink />
      </Suspense>
      <span className="flex items-center gap-2 text-xs text-ink-soft">Secured by <Logo /></span>
    </div>
  );
}
