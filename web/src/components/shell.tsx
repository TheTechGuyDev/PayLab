'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useState } from 'react';
import { Icon, Logo, type IconName } from './icons';

export interface NavItem {
  href: string;
  label: string;
  icon: IconName;
}

/* ---------- Test / live mode (merchant side) ---------- */

const ModeContext = createContext<{ live: boolean; setLive: (v: boolean) => void }>({ live: false, setLive: () => {} });
export const useMode = () => useContext(ModeContext);

export function ModeProvider({ children }: { children: React.ReactNode }) {
  const [live, setLive] = useState(false);
  useEffect(() => {
    try {
      setLive(localStorage.getItem('paylab-mode') === 'live');
    } catch {
      /* storage blocked: stay in test mode */
    }
  }, []);
  const update = (v: boolean) => {
    setLive(v);
    try {
      localStorage.setItem('paylab-mode', v ? 'live' : 'test');
    } catch {
      /* ignore */
    }
  };
  return <ModeContext.Provider value={{ live, setLive: update }}>{children}</ModeContext.Provider>;
}

export function ModeToggle() {
  const { live, setLive } = useMode();
  return (
    <button
      type="button"
      onClick={() => setLive(!live)}
      aria-pressed={live}
      className={`inline-flex h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium ${
        live ? 'border-[#A9DCC8] bg-brand-tint text-brand' : 'border-[#F3D9A4] bg-warn-bg text-warn-ink'
      }`}
    >
      <span className={`h-2 w-2 rounded-full ${live ? 'bg-brand-bright' : 'bg-warn-dot'}`} />
      {live ? 'Live mode' : 'Test mode'}
    </button>
  );
}

export function TestBanner() {
  const { live } = useMode();
  if (live) {
    return (
      <div role="status" className="rounded-lg bg-bad-bg px-4 py-3 text-sm text-bad-ink">
        Live mode is not available yet. PayLab is in simulation until CBN authorisation and a partner bank are in place. You are still seeing test data.
      </div>
    );
  }
  return (
    <div role="status" className="rounded-lg bg-warn-bg px-4 py-3 text-sm text-warn-ink">
      You are viewing test data. No real money moves in test mode.
    </div>
  );
}

/* ---------- Shell ---------- */

export function AppShell({
  nav,
  footerNav,
  sub,
  topRight,
  children,
}: {
  nav: NavItem[];
  footerNav?: NavItem[];
  sub: string;
  topRight?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  const isActive = (href: string) => {
    const clean = (p: string) => p.replace(/\/$/, '');
    const p = clean(pathname);
    const h = clean(href);
    const root = nav[0]?.href ? clean(nav[0].href) : '';
    return h === root ? p === h : p === h || p.startsWith(`${h}/`);
  };

  const link = (item: NavItem) => (
    <Link
      key={item.href}
      href={item.href}
      aria-current={isActive(item.href) ? 'page' : undefined}
      className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm ${
        isActive(item.href) ? 'bg-side-hover font-medium text-white' : 'text-side-text hover:bg-side-hover hover:text-white'
      }`}
    >
      <Icon name={item.icon} />
      {item.label}
    </Link>
  );

  return (
    <div className="flex min-h-screen">
      <nav
        aria-label="Main"
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col gap-1 overflow-y-auto bg-side px-4 py-6 transition-transform lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="mb-6 flex items-center justify-between px-2">
          <Link href="/" aria-label="PayLab home">
            <Logo dark sub={sub} />
          </Link>
          <button type="button" className="grid h-9 w-9 place-items-center rounded-lg text-side-text lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
            <Icon name="close" />
          </button>
        </div>
        {nav.map(link)}
        {footerNav?.length ? (
          <>
            <div className="mx-2 my-4 h-px bg-side-rule" />
            {footerNav.map(link)}
          </>
        ) : null}
      </nav>
      {open ? <button type="button" aria-label="Close menu" className="fixed inset-0 z-30 bg-[#0F1720]/40 lg:hidden" onClick={() => setOpen(false)} /> : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-line bg-white/90 px-4 backdrop-blur sm:px-8">
          <button type="button" className="grid h-11 w-11 place-items-center rounded-lg hover:bg-canvas lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            <Icon name="menu" />
          </button>
          <div className="hidden text-sm text-ink-soft lg:block">{sub}</div>
          <div className="flex items-center gap-3">{topRight}</div>
        </div>
        <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-6 px-4 py-6 sm:px-8">{children}</main>
      </div>
    </div>
  );
}

export function Avatar({ name }: { name: string }) {
  const initials = name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('');
  return (
    <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-tint text-[13px] font-semibold text-brand" aria-hidden>
      {initials}
    </span>
  );
}
