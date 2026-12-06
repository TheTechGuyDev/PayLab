import Link from 'next/link';
import { HeroDemo } from '@/components/landing/hero-demo';
import { SiteFooter, SiteHeader } from '@/components/landing/site-chrome';
import { CodeTabs, LangProvider } from '@/components/docs';
import { samples } from '@/lib/docs/samples';

const platforms = [
  'Online stores',
  'SaaS products',
  'Marketplaces',
  'Wallet and fintech apps',
  'Ride-hailing and delivery',
  'Schools and exam portals',
  'Events and ticketing',
  'NGOs and churches',
];

export default function Home() {
  return (
    <div className="bg-white text-ink">
      <SiteHeader />

      <main>
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-20 pt-10 lg:grid-cols-[1.05fr_1fr] lg:pt-16">
          <div>
            <p className="mb-6 inline-flex rounded-full bg-warn-bg px-3 py-1 text-xs font-medium text-warn-ink">
              Simulation preview. No real money moves yet.
            </p>
            <h1 className="font-brick text-[44px] font-extrabold leading-[1.02] tracking-[-0.025em] sm:text-[64px]">
              Get paid by bank transfer. Know the second it lands.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-ink-soft">
              PayLab gives every order, user and invoice its own account number, confirms each transfer with the bank, and settles you the same day. One API for collections, payouts and refunds.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/signup/" className="btn-primary h-12 px-6 text-[15px]">
                Create a free test account
              </Link>
              <Link href="/docs/quickstart/" className="btn-secondary h-12 px-6 text-[15px]">
                Read the quickstart
              </Link>
            </div>
            <dl className="mt-12 grid max-w-md grid-cols-3 gap-6 border-t border-line pt-6">
              <div>
                <dt className="text-xs text-ink-soft">Transfer fee</dt>
                <dd className="mt-1 font-brick text-xl font-bold">1%</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-soft">Fee cap</dt>
                <dd className="mt-1 font-brick text-xl font-bold">₦1,000</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-soft">Settlement</dt>
                <dd className="mt-1 font-brick text-xl font-bold">Same day</dd>
              </div>
            </dl>
          </div>
          <HeroDemo />
        </section>

        {/* Who it's for */}
        <section aria-labelledby="for" className="border-y border-line bg-sand/60">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-3 px-5 py-6">
            <h2 id="for" className="text-sm font-semibold text-brand-dark">Built for</h2>
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink">
              {platforms.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
        </section>

        {/* Collect */}
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-24 lg:grid-cols-2">
          <div>
            <h2 className="font-brick text-4xl font-bold leading-tight tracking-[-0.02em]">An account number for every payment</h2>
            <p className="mt-5 text-lg leading-8 text-ink-soft">
              Your customer gets a number that only exists for their order. When the money arrives, PayLab matches it, checks the amount, and tells your server. Wrong amounts are held for review, never guessed.
            </p>
            <ul className="mt-6 flex list-disc flex-col gap-3 pl-5 text-[15px]">
              <li>Hosted checkout, or show the account in your own app</li>
              <li>Payment links you can share on WhatsApp with no code</li>
              <li>Cards through a licensed processor, added after go-live</li>
            </ul>
          </div>
          <div className="rounded-3xl bg-sand p-6 sm:p-10">
            <div className="mx-auto max-w-sm rounded-2xl bg-white p-6 shadow-[0_20px_50px_-25px_rgba(6,42,34,0.35)]">
              <p className="text-sm text-ink-soft">Ade Stores</p>
              <p className="mt-1 font-brick text-3xl font-bold">₦45,000</p>
              <div className="mt-5 rounded-xl border border-line p-4">
                <p className="text-xs text-ink-soft">Transfer to</p>
                <p className="mt-1 font-code text-xl tracking-[0.1em]">99 1234 5678</p>
                <p className="mt-1 text-sm">PayLab/Ade Stores</p>
              </div>
              <p className="mt-4 text-center text-sm text-ink-soft">Waiting for your transfer</p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sand">
                <div className="h-full w-2/3 rounded-full bg-brand-bright" />
              </div>
            </div>
          </div>
        </section>

        {/* Accounts + payouts, dark band */}
        <section className="bg-lagoon text-white">
          <div className="mx-auto grid max-w-6xl gap-16 px-5 py-24 lg:grid-cols-2">
            <div>
              <h2 className="font-brick text-4xl font-bold leading-tight tracking-[-0.02em]">Bank accounts for your users</h2>
              <p className="mt-5 text-lg leading-8 text-lagoon-mist">
                Give each user, student or rider a permanent account number. Every transfer into it is credited to them automatically, with the sender&apos;s name and bank.
              </p>
              <ul className="mt-8 divide-y divide-lagoon-line rounded-2xl border border-lagoon-line">
                {[
                  ['Ada Obi', '99 4410 2231', '₦120,000'],
                  ['Tolu Ajayi (JSS2B)', '99 8823 1904', '₦85,500'],
                  ['GoRide driver 17', '99 1307 6650', '₦18,500'],
                ].map(([name, num, total]) => (
                  <li key={num} className="flex items-center justify-between gap-4 px-5 py-4 text-sm">
                    <span>
                      <span className="block font-medium">{name}</span>
                      <span className="font-code text-xs text-lagoon-mist">{num}</span>
                    </span>
                    <span className="font-medium text-mint">{total}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="font-brick text-4xl font-bold leading-tight tracking-[-0.02em]">Pay sellers, drivers and staff</h2>
              <p className="mt-5 text-lg leading-8 text-lagoon-mist">
                Send one payout or a thousand in a single call. We check every account name before money moves, and if a bank returns a transfer, it lands back in your balance.
              </p>
              <ul className="mt-8 divide-y divide-lagoon-line rounded-2xl border border-lagoon-line">
                {[
                  ['Mama Put Kitchen', 'GTBank', 'Paid'],
                  ['Driver 23 earnings', 'Access Bank', 'Paid'],
                  ['Supplier invoice 88', 'Wema Bank', 'Sending'],
                ].map(([name, bank, status]) => (
                  <li key={name} className="flex items-center justify-between gap-4 px-5 py-4 text-sm">
                    <span>
                      <span className="block font-medium">{name}</span>
                      <span className="text-xs text-lagoon-mist">{bank}</span>
                    </span>
                    <span className={status === 'Paid' ? 'text-mint' : 'text-[#F5C76B]'}>{status}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Developers */}
        <section className="mx-auto grid max-w-6xl items-start gap-12 px-5 py-24 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <h2 className="font-brick text-4xl font-bold leading-tight tracking-[-0.02em]">Five minutes from sign-up to first payment</h2>
            <p className="mt-5 text-lg leading-8 text-ink-soft">
              Plain REST and JSON, with the same example in five languages on every page of the docs.
            </p>
            <dl className="mt-8 flex flex-col gap-5 text-[15px]">
              <div>
                <dt className="font-semibold">Safe retries</dt>
                <dd className="mt-1 text-ink-soft">Send an Idempotency-Key and a retried request can never charge or pay twice.</dd>
              </div>
              <div>
                <dt className="font-semibold">Signed webhooks</dt>
                <dd className="mt-1 text-ink-soft">Every event is signed and retried for three days if your server is down.</dd>
              </div>
              <div>
                <dt className="font-semibold">A test bank you control</dt>
                <dd className="mt-1 text-ink-soft">Magic amounts and account numbers trigger failures, timeouts and reversals on purpose.</dd>
              </div>
            </dl>
            <Link href="/docs/" className="mt-8 inline-flex font-medium text-brand hover:underline">
              Browse the API docs
            </Link>
          </div>
          <div className="min-w-0">
            <LangProvider>
              <CodeTabs codes={samples({ method: 'POST', path: '/payments', body: { amount: 4500000, email: 'chioma@example.com', reference: 'order_1001' } })} />
            </LangProvider>
          </div>
        </section>

        {/* Pricing teaser */}
        <section className="mx-auto max-w-6xl px-5 pb-24">
          <div className="grid gap-10 rounded-3xl bg-sand px-6 py-12 sm:px-12 lg:grid-cols-[1fr_1.2fr] lg:items-center">
            <div>
              <h2 className="font-brick text-4xl font-bold leading-tight tracking-[-0.02em]">Pay less on every transfer</h2>
              <p className="mt-4 text-lg leading-8 text-ink-soft">No setup fee, no monthly fee, no fee to settle. You pay only when you get paid.</p>
              <Link href="/pricing/" className="btn-primary mt-7 h-12 px-6">
                See full pricing
              </Link>
            </div>
            <dl className="grid gap-4 sm:grid-cols-3">
              {[
                ['Bank transfer', '1%', 'capped at ₦1,000'],
                ['Virtual account', '1%', 'capped at ₦250'],
                ['Payouts', '₦10', 'up to ₦5,000'],
              ].map(([k, v, n]) => (
                <div key={k} className="rounded-2xl bg-white p-5">
                  <dt className="text-sm text-ink-soft">{k}</dt>
                  <dd className="mt-2 font-brick text-3xl font-bold">{v}</dd>
                  <dd className="mt-1 text-sm text-ink-soft">{n}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* Honest status */}
        <section className="mx-auto max-w-3xl px-5 pb-24 text-center">
          <h2 className="font-brick text-3xl font-bold tracking-[-0.02em]">Where PayLab is today</h2>
          <p className="mt-4 text-lg leading-8 text-ink-soft">
            Everything works end to end against a simulated bank, so you can build and test your integration now. Live payments will switch on after PayLab is admitted to the CBN Regulatory Sandbox and a licensed partner bank is connected.
          </p>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
