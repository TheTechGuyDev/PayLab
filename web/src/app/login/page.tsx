'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AuthCard } from '@/components/auth-card';
import { Field, Notice } from '@/components/ui';
import { api, errorText, session } from '@/lib/api';

type LoginResult = { two_factor_required: boolean; token?: string; challenge_token?: string };

export default function LoginPage() {
  const router = useRouter();
  const [challenge, setChallenge] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const next = () => {
    const to = new URLSearchParams(window.location.search).get('next');
    router.push(to === 'admin' ? '/admin/' : '/dashboard/');
  };

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      if (!challenge) {
        const r = await api<LoginResult>('/auth/login', { method: 'POST', auth: false, body: { email: f.get('email'), password: f.get('password') } });
        if (r.two_factor_required && r.challenge_token) setChallenge(r.challenge_token);
        else if (r.token) {
          session.setToken(r.token);
          next();
        }
      } else {
        const r = await api<{ token: string }>('/auth/login/2fa', { method: 'POST', auth: false, body: { challenge_token: challenge, code: f.get('code') } });
        session.setToken(r.token);
        next();
      }
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard
      title={challenge ? 'Enter your 2FA code' : 'Sign in to PayLab'}
      sub={challenge ? 'Open your authenticator app and enter the 6-digit code.' : 'Welcome back.'}
      footer={
        <>
          New to PayLab?{' '}
          <Link href="/signup/" className="font-medium text-brand hover:underline">
            Create an account
          </Link>{' '}
          or{' '}
          <button
            type="button"
            className="font-medium text-brand hover:underline"
            onClick={() => {
              session.startDemo();
              router.push('/dashboard/');
            }}
          >
            explore the demo
          </button>
        </>
      }
    >
      <form className="flex flex-col gap-4" onSubmit={submit}>
        {!challenge ? (
          <>
            <Field label="Email">
              <input name="email" className="input" type="email" autoComplete="email" required />
            </Field>
            <Field label="Password">
              <input name="password" className="input" type="password" autoComplete="current-password" required />
            </Field>
          </>
        ) : (
          <Field label="Authentication code">
            <input name="code" className="input tracking-[0.4em]" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" required autoFocus />
          </Field>
        )}
        {error ? <Notice kind="bad">{error}</Notice> : null}
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? 'Signing in' : challenge ? 'Verify and sign in' : 'Continue'}
        </button>
      </form>
    </AuthCard>
  );
}
