'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AppShell, Avatar, type NavItem } from '@/components/shell';
import { api, ApiError, errorText, session } from '@/lib/api';
import { demoAdmin } from '@/lib/demo';

const nav: NavItem[] = [
  { href: '/admin/', label: 'Overview', icon: 'home' },
  { href: '/admin/merchants/', label: 'Merchants', icon: 'users' },
  { href: '/admin/reconciliation/', label: 'Reviews and recon', icon: 'scale' },
  { href: '/admin/transactions/', label: 'Transactions', icon: 'list' },
  { href: '/admin/payouts/', label: 'Payouts', icon: 'send' },
  { href: '/admin/ledger/', label: 'Ledger', icon: 'book' },
  { href: '/admin/webhooks/', label: 'Webhooks health', icon: 'webhook' },
  { href: '/admin/kyc/', label: 'KYC review', icon: 'shield' },
  { href: '/admin/risk/', label: 'Risk and AML', icon: 'alert' },
  { href: '/admin/partners/', label: 'Bank partners', icon: 'bank' },
];

const footerNav: NavItem[] = [
  { href: '/admin/pricing/', label: 'Pricing and fees', icon: 'tag' },
  { href: '/admin/staff/', label: 'Staff and roles', icon: 'team' },
  { href: '/admin/audit/', label: 'Audit log', icon: 'log' },
];

interface Staff { userId: string; role: string; name: string }

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [staff, setStaff] = useState<Staff | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (session.isDemo()) {
      setStaff(demoAdmin('/admin/me') as Staff);
      return;
    }
    if (!session.token()) {
      router.replace('/login/?next=admin');
      return;
    }
    api<Staff>('/admin/me')
      .then(setStaff)
      .catch((e) => {
        if (e instanceof ApiError && e.status === 401) router.replace('/login/?next=admin');
        else setProblem(errorText(e));
      });
  }, [router]);

  if (problem) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
        <div className="card max-w-md p-8 text-center">
          <h1 className="text-lg font-semibold">No access to the admin console</h1>
          <p className="mt-2 text-sm text-ink-soft">{problem}</p>
          <div className="mt-6 flex justify-center gap-3">
            <Link href="/dashboard/" className="btn-primary">Go to your dashboard</Link>
            <button type="button" className="btn-secondary" onClick={() => { session.startDemo(); window.location.reload(); }}>View the demo</button>
          </div>
        </div>
      </div>
    );
  }
  if (!staff) return <div className="min-h-screen bg-canvas" aria-busy="true" />;

  return (
          <AppShell
        nav={nav}
        footerNav={footerNav}
        sub="Internal admin console"
        topRight={
          <>
            <span className="hidden rounded-full bg-warn-bg px-3 py-1 text-xs font-medium text-warn-ink sm:inline">{session.isDemo() ? 'Demo data' : 'Simulation'}</span>
            <button type="button" className="rounded-lg p-1 hover:bg-canvas" aria-label={`Signed in as ${staff.name}. Sign out`} title="Sign out" onClick={() => { session.clear(); router.push('/login/?next=admin'); }}>
              <Avatar name={staff.name} />
            </button>
          </>
        }
      >
        {children}
      </AppShell>
  );
}
