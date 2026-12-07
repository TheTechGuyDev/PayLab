import Link from 'next/link';
import { Logo, LogoMark } from '@/components/icons';

export function SiteHeader() {
  return (
    <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5">
      <Link href="/" aria-label="PayLab home">
        <Logo />
      </Link>
      <nav aria-label="Main" className="flex items-center gap-1 sm:gap-2">
        <Link href="/docs/" className="hidden rounded-lg px-3 py-2 text-sm font-medium text-ink hover:bg-sand sm:inline">
          Docs
        </Link>
        <Link href="/pricing/" className="hidden rounded-lg px-3 py-2 text-sm font-medium text-ink hover:bg-sand sm:inline">
          Pricing
        </Link>
        <Link href="/login/" className="rounded-lg px-3 py-2 text-sm font-medium text-ink hover:bg-sand">
          Sign in
        </Link>
        <Link href="/signup/" className="btn-primary h-10">
          Create account
        </Link>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="bg-lagoon-deep text-lagoon-mist">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:grid-cols-[2fr_1fr_1fr_1fr]">
        <div>
          <p className="flex items-center gap-2 font-brick text-2xl font-bold text-white"><LogoMark size={32} dark />PayLab</p>
          <p className="mt-3 max-w-xs text-sm leading-6">
            Payment infrastructure for Nigerian platforms. In simulation: live payments start after CBN authorisation and a licensed partner bank.
          </p>
        </div>
        <nav aria-label="Product" className="flex flex-col gap-2 text-sm">
          <p className="mb-1 font-medium text-white">Product</p>
          <Link href="/pricing/" className="hover:text-white">Pricing</Link>
          <Link href="/dashboard/" className="hover:text-white">Dashboard</Link>
          <Link href="/checkout/" className="hover:text-white">Checkout demo</Link>
        </nav>
        <nav aria-label="Developers" className="flex flex-col gap-2 text-sm">
          <p className="mb-1 font-medium text-white">Developers</p>
          <Link href="/docs/quickstart/" className="hover:text-white">Quickstart</Link>
          <Link href="/docs/api-payments/" className="hover:text-white">API reference</Link>
          <Link href="/docs/webhooks/" className="hover:text-white">Webhooks</Link>
        </nav>
        <nav aria-label="Guides" className="flex flex-col gap-2 text-sm">
          <p className="mb-1 font-medium text-white">Guides</p>
          <Link href="/docs/guide-marketplaces/" className="hover:text-white">Marketplaces</Link>
          <Link href="/docs/guide-fintech/" className="hover:text-white">Fintech apps</Link>
          <Link href="/docs/guide-mobility/" className="hover:text-white">Ride-hailing</Link>
        </nav>
      </div>
    </footer>
  );
}
