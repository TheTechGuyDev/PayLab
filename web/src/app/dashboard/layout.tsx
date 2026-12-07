'use client';

import { useRouter } from 'next/navigation';
import { AppShell, Avatar, ModeProvider, ModeToggle, type NavItem } from '@/components/shell';
import { MerchantSession, useSession } from '@/components/merchant-session';
import { session } from '@/lib/api';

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

function Shell({ children }: { children: React.ReactNode }) {
  const { me } = useSession();
  const router = useRouter();
  const name = `${me.user.first_name} ${me.user.last_name}`;
  return (
    <AppShell
      nav={nav}
      footerNav={footerNav}
      sub={me.business.name}
      topRight={
        <>
          <ModeToggle />
          <button
            type="button"
            className="flex items-center gap-2 rounded-lg p-1 hover:bg-canvas"
            aria-label={`Signed in as ${name}. Sign out`}
            title="Sign out"
            onClick={() => {
              session.clear();
              router.push('/login/');
            }}
          >
            <Avatar name={name} />
          </button>
        </>
      }
    >
      {children}
    </AppShell>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <ModeProvider>
      <MerchantSession>
        <Shell>{children}</Shell>
      </MerchantSession>
    </ModeProvider>
  );
}
