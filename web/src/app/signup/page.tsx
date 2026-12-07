'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AuthCard } from '@/components/auth-card';
import { CopyField, Field, Notice } from '@/components/ui';
import { api, errorText, session } from '@/lib/api';

const industries: [string, string][] = [
  ['ecommerce', 'E-commerce'],
  ['saas', 'SaaS or subscriptions'],
  ['marketplace', 'Marketplace'],
  ['fintech', 'Fintech or wallet app'],
  ['education', 'Education'],
  ['logistics', 'Logistics or delivery'],
  ['ride_hailing', 'Ride-hailing'],
  ['events', 'Events or ticketing'],
  ['ngo', 'NGO or charity'],
  ['other', 'Other'],
];

interface SignupResult {
  token: string;
  keys: { public_key: string; secret_key: string };
}

export default function SignupPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [keys, setKeys] = useState<SignupResult['keys'] | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError(null);
    try {
      const r = await api<SignupResult>('/auth/signup', { method: 'POST', auth: false, body: f });
      session.setToken(r.token);
      setKeys(r.keys);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  if (keys) {
    return (
      <AuthCard title="Your test keys are ready" sub="Copy your secret key now. For your security we only show it once." footer={<>You can roll new keys any time in Developers.</>}>
        <div className="flex flex-col gap-4">
          <CopyField label="Secret key (server only)" value={keys.secret_key} secret />
          <CopyField label="Public key" value={keys.public_key} />
          <Notice kind="warn">Never put the secret key in a mobile app, website code or a public repo.</Notice>
          <button type="button" className="btn-primary" onClick={() => router.push('/dashboard/')}>
            Go to your dashboard
          </button>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Create your PayLab account"
      sub="Start in test mode for free. Go live after business verification."
      footer={
        <>
          Already have an account?{' '}
          <Link href="/login/" className="font-medium text-brand hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form className="flex flex-col gap-4" onSubmit={submit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name">
            <input name="first_name" className="input" required autoComplete="given-name" />
          </Field>
          <Field label="Last name">
            <input name="last_name" className="input" required autoComplete="family-name" />
          </Field>
        </div>
        <Field label="Business name">
          <input name="business_name" className="input" required minLength={2} autoComplete="organization" />
        </Field>
        <Field label="What does your business do?">
          <select name="industry" className="input" required defaultValue="">
            <option value="" disabled>
              Choose one
            </option>
            {industries.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Work email">
          <input name="email" className="input" type="email" required autoComplete="email" />
        </Field>
        <Field label="Password" hint="At least 12 characters.">
          <input name="password" className="input" type="password" minLength={12} required autoComplete="new-password" />
        </Field>
        {error ? <Notice kind="bad">{error}</Notice> : null}
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? 'Creating your account' : 'Create account'}
        </button>
        <p className="text-xs text-ink-soft">By creating an account you agree to PayLab&apos;s terms and privacy policy.</p>
      </form>
    </AuthCard>
  );
}
