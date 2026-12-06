import Link from 'next/link';
import { SiteFooter, SiteHeader } from '@/components/landing/site-chrome';
import { FeeCalculator } from '@/components/landing/fee-calculator';

export const metadata = { title: 'Pricing' };

const collect = [
  ['Bank transfer at checkout', '1%', 'capped at ₦1,000 per payment'],
  ['Transfer into a virtual account', '1%', 'capped at ₦250 per transfer'],
  ['Local cards (Verve, Visa, Mastercard)', '1.5%', 'capped at ₦2,000, when cards launch'],
  ['Payment links', '₦0 extra', 'you pay the fee of the channel used'],
];

const send = [
  ['Payout up to ₦5,000', '₦10'],
  ['Payout from ₦5,001 to ₦50,000', '₦20'],
  ['Payout above ₦50,000', '₦40'],
  ['Settlement to your own bank account', 'Free'],
  ['Refunds', 'Free'],
  ['Account name check', 'Free'],
];

const free = ['Account setup', 'Monthly subscription', 'Test mode and the simulator', 'Webhooks and API access', 'Team members', 'Dashboard exports'];

export default function PricingPage() {
  return (
    <div className="bg-white text-ink">
      <SiteHeader />
      <main>
        <section className="mx-auto max-w-6xl px-5 pb-16 pt-10 lg:pt-16">
          <h1 className="max-w-3xl font-brick text-[44px] font-extrabold leading-[1.04] tracking-[-0.025em] sm:text-[60px]">
            You pay when you get paid. Nothing else.
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-ink-soft">
            No setup fee, no monthly fee, no settlement fee. Every price below is per transaction, in naira, and the same for every business. When you refund, our fee on the original payment is not returned.
          </p>
        </section>

        <section className="mx-auto grid max-w-6xl gap-6 px-5 lg:grid-cols-[1.3fr_1fr]">
          <div className="rounded-3xl bg-lagoon p-6 text-white sm:p-10">
            <h2 className="font-brick text-2xl font-bold">Collecting money</h2>
            <dl className="mt-6 divide-y divide-lagoon-line">
              {collect.map(([k, v, n]) => (
                <div key={k} className="grid gap-1 py-5 sm:grid-cols-[1fr_auto] sm:items-baseline sm:gap-6">
                  <dt className="text-[15px]">{k}</dt>
                  <dd className="sm:text-right">
                    <span className="font-brick text-3xl font-bold text-mint">{v}</span>
                    <span className="block text-sm text-lagoon-mist">{n}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="rounded-3xl bg-sand p-6 sm:p-10">
            <h2 className="font-brick text-2xl font-bold">Sending money</h2>
            <dl className="mt-6 divide-y divide-line">
              {send.map(([k, v]) => (
                <div key={k} className="flex items-baseline justify-between gap-6 py-4">
                  <dt className="text-[15px]">{k}</dt>
                  <dd className="text-right font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="font-brick text-4xl font-bold tracking-[-0.02em]">Compare one payment</h2>
          <p className="mt-3 max-w-2xl text-lg leading-8 text-ink-soft">
            Bank transfer fees for Nigerian businesses, using each provider&apos;s published rate as of December 2026.
          </p>
          <div className="mt-8">
            <FeeCalculator />
          </div>
          <p className="mt-4 text-sm text-ink-soft">
            Sources: <a className="text-brand hover:underline" href="https://paystack.com/pricing">Paystack pricing</a>,{' '}
            <a className="text-brand hover:underline" href="https://bachs.io/pricing">Bachs pricing</a>, and published summaries of Flutterwave&apos;s Nigeria rates. Prices change; check each provider before deciding.
          </p>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-20">
          <h2 className="font-brick text-3xl font-bold tracking-[-0.02em]">Always free</h2>
          <ul className="mt-6 grid gap-x-8 gap-y-3 text-[15px] sm:grid-cols-2 lg:grid-cols-3">
            {free.map((f) => (
              <li key={f} className="flex items-center gap-3">
                <span className="h-2 w-2 rounded-full bg-brand-bright" aria-hidden />
                {f}
              </li>
            ))}
          </ul>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-24">
          <div className="flex flex-col items-start justify-between gap-6 rounded-3xl border border-line p-8 sm:flex-row sm:items-center sm:p-12">
            <div>
              <h2 className="font-brick text-3xl font-bold tracking-[-0.02em]">Processing over ₦50m a month?</h2>
              <p className="mt-2 text-lg text-ink-soft">Create an account and we&apos;ll agree lower rates with you, in writing.</p>
            </div>
            <Link href="/signup/" className="btn-primary h-12 px-6">
              Create an account
            </Link>
          </div>
          <p className="mt-6 text-sm text-ink-soft">
            PayLab is in simulation. These are the prices we plan to launch with; they may change before live payments start.
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
