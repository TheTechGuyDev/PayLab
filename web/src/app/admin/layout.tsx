'use client';

import Link from 'next/link';
import { AppShell, Avatar, type NavItem } from '@/components/shell';

const nav: NavItem[] = [
  { href: '/admin/', label: 'Overview', icon: 'home' },
  { href: '/admin/merchants/', label: 'Merchants', icon: 'users' },
  { href: '/admin/kyc/', label: 'KYC review', icon: 'shield' },
  { href: '/admin/risk/', label: 'Risk and AML', icon: 'alert' },
  { href: '/admin/transactions/', label: 'Transactions', icon: 'list' },
  { href: '/admin/payouts/', label: 'Payouts', icon: 'send' },
  { href: '/admin/reconciliation/', label: 'Reconciliation', icon: 'scale' },
  { href: '/admin/ledger/', label: 'Ledger', icon: 'book' },
  { href: '/admin/partners/', label: 'Bank partners', icon: 'bank' },
  { href: '/admin/webhooks/', label: 'Webhooks health', icon: 'webhook' },
];

const footerNav: NavItem[] = [
  { href: '/admin/pricing/', label: 'Pricing and fees', icon: 'tag' },
  { href: '/admin/staff/', label: 'Staff and roles', icon: 'team' },
  { href: '/admin/audit/', label: 'Audit log', icon: 'log' },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell
      nav={nav}
      footerNav={footerNav}
      sub="Internal admin console"
      topRight={
        <>
          <span className="hidden rounded-full bg-warn-bg px-3 py-1 text-xs font-medium text-warn-ink sm:inline">Simulation</span>
          <Link href="/login/" className="rounded-lg p-1 hover:bg-canvas" aria-label="Signed in as Temidayo Hassan. Sign out">
            <Avatar name="Temidayo Hassan" />
          </Link>
        </>
      }
    >
      {children}
    </AppShell>
  );
}
