'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useState } from 'react';
import { api, errorText, session } from '@/lib/api';
import { demoMe } from '@/lib/demo';
import type { Me } from '@/lib/types';
import { useMode } from './shell';

interface Ctx {
  me: Me;
  demo: boolean;
  mode: 'test' | 'live';
  /** Prefix for this business's dashboard data endpoints in the current mode. */
  base: string;
  refreshMe: () => void;
}

const SessionContext = createContext<Ctx | null>(null);

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside MerchantSession');
  return ctx;
}

/** Loads the signed-in user, or sends them to sign in. Demo mode uses sample data. */
export function MerchantSession({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { live } = useMode();
  const [me, setMe] = useState<Me | null>(null);
  const [demo, setDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (session.isDemo()) {
      setDemo(true);
      setMe(demoMe);
      return;
    }
    if (!session.token()) {
      router.replace('/login/');
      return;
    }
    api<Me>('/dashboard/me')
      .then(setMe)
      .catch((e) => {
        if (!session.token()) router.replace('/login/');
        else setError(errorText(e));
      });
  }, [router, tick]);

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
        <div className="card max-w-md p-8 text-center">
          <h1 className="text-lg font-semibold">We couldn&apos;t load your dashboard</h1>
          <p className="mt-2 text-sm text-ink-soft">{error}</p>
          <div className="mt-6 flex justify-center gap-3">
            <button type="button" className="btn-primary" onClick={() => { setError(null); setTick((t) => t + 1); }}>
              Try again
            </button>
            <Link href="/login/" className="btn-secondary" onClick={() => session.clear()}>
              Sign in again
            </Link>
          </div>
        </div>
      </div>
    );
  }
  if (!me) return <div className="min-h-screen bg-canvas" aria-busy="true" />;

  const mode = live ? 'live' : 'test';
  return (
    <SessionContext.Provider value={{ me, demo, mode, base: `/dashboard/data/${mode}`, refreshMe: () => setTick((t) => t + 1) }}>
      {children}
    </SessionContext.Provider>
  );
}

export function DemoBanner() {
  const { demo } = useSession();
  if (!demo) return null;
  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-info-bg px-4 py-3 text-sm text-info-ink">
      <span>You are exploring the demo with sample data. Nothing you do here is saved.</span>
      <Link href="/signup/" className="font-medium underline" onClick={() => session.clear()}>
        Create a real test account
      </Link>
    </div>
  );
}

/** Shown while a list loads, fails, or is empty. */
export function LoadState({ loading, error, empty, onRetry, children }: { loading: boolean; error: string | null; empty?: string | false; onRetry?: () => void; children: React.ReactNode }) {
  if (loading) return <p className="px-4 py-10 text-center text-sm text-ink-soft" aria-busy="true">Loading</p>;
  if (error)
    return (
      <div className="px-4 py-10 text-center text-sm">
        <p className="text-bad-ink">{error}</p>
        {onRetry ? <button type="button" className="btn-secondary btn-sm mt-3" onClick={onRetry}>Try again</button> : null}
      </div>
    );
  if (empty) return <p className="px-4 py-10 text-center text-sm text-ink-soft">{empty}</p>;
  return <>{children}</>;
}
