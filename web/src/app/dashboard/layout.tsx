'use client';

import Link from 'next/link';
import { AppShell, Avatar, ModeProvider, ModeToggle, type NavItem } from '@/components/shell';
import { business } from '@/lib/mock-merchant';

const nav: NavItem[] = [
  { href: '/dashboard/', label: 'Home', icon: 'home' },
  { href: '/dashboard/transactions/', label: 'Transactions', icon: 'list' },
  { href: '/dashboard/customers/', label: 'Customers', icon: 'users' },
  { href: '/dashboard/payouts/', label: 'Payouts', icon: 'send' },
  { href: '/dashboard/virtual-accounts/', label: 'Virtual accounts', icon: 'bank' },
  { href: '/dashboard/payment-links/', label: 'Payment links', icon: 'link' },
  { href: '/dashboard/refunds/', label: 'Refunds', icon: 'undo' },
  { href: '/dashboard/settlements/', label: 'Settlements', icon: 'calendar' },
];

const footerNav: NavItem[] = [
  { href: '/dashboard/developers/', label: 'Developers', icon: 'code' },
  { href: '/dashboard/team/', label: 'Team', icon: 'team' },
  { href: '/dashboard/settings/', label: 'Settings', icon: 'settings' },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <ModeProvider>
      <AppShell
        nav={nav}
        footerNav={footerNav}
        sub={business.name}
        topRight={
          <>
            <ModeToggle />
            <Link href="/login/" className="flex items-center gap-2 rounded-lg p-1 hover:bg-canvas" aria-label={`Signed in as ${business.owner}. Sign out`}>
              <Avatar name={business.owner} />
            </Link>
          </>
        }
      >
        {children}
      </AppShell>
    </ModeProvider>
  );
}
