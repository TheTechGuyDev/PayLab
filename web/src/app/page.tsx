import Link from 'next/link';
import { Logo } from '@/components/icons';

const platforms = [
  ['E-commerce', 'Checkout, payment links, order verification'],
  ['SaaS and subscriptions', 'Recurring billing, invoices, dunning'],
  ['Marketplaces', 'Split payments, seller payouts'],
  ['Fintech apps', 'Bank accounts for your users, transfers'],
  ['Ride-hailing and logistics', 'Rider payments, driver payouts'],
  ['Schools and events', 'Fees, tickets, reconciliation'],
];

export default function Home() {
  return (
    <div className="min-h-screen bg-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Logo />
        <nav aria-label="Top" className="flex items-center gap-3">
          <Link href="/docs/" className="hidden text-sm font-medium text-ink hover:text-brand sm:inline">
            Docs
          </Link>
          <Link href="/login/" className="btn-secondary">
            Sign in
          </Link>
          <Link href="/signup/" className="btn-primary">
            Create account
          </Link>
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-6 pb-20">
        <section className="py-16 sm:py-24">
          <p className="mb-4 inline-flex rounded-full bg-warn-bg px-3 py-1 text-xs font-medium text-warn-ink">
            Simulation preview: no real money moves yet
          </p>
          <h1 className="max-w-3xl font-display text-4xl font-semibold leading-tight sm:text-5xl">
            Payment infrastructure for every Nigerian platform.
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-ink-soft">
            Collect payments, create bank accounts for your users, send payouts and settle the same day, through one clear API.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/dashboard/" className="btn-primary">
              Open merchant dashboard
            </Link>
            <Link href="/docs/" className="btn-secondary">
              Read the API docs
            </Link>
            <Link href="/admin/" className="btn-secondary">
              Open admin console
            </Link>
          </div>
        </section>

        <section aria-labelledby="who" className="border-t border-line pt-12">
          <h2 id="who" className="font-display text-2xl font-semibold">
            Built for more than online shops
          </h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {platforms.map(([name, text]) => (
              <div key={name} className="card p-5">
                <h3 className="font-semibold">{name}</h3>
                <p className="mt-1 text-sm text-ink-soft">{text}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-line py-6 text-center text-xs text-ink-soft">
        PayLab is in development. Live payments will only start after CBN authorisation and a licensed partner bank.
      </footer>
    </div>
  );
}
