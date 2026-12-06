'use client';

import { useEffect, useState } from 'react';

/**
 * The one orchestrated moment on the landing page: a payment is created,
 * the customer transfers, the money lands and the merchant's server hears
 * about it. Plays once; respects reduced motion.
 */
const STEPS = [0, 900, 2100, 3300, 4300];

export function HeroDemo() {
  const [step, setStep] = useState(0);
  const [run, setRun] = useState(0);

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setStep(4);
      return;
    }
    setStep(0);
    const timers = STEPS.map((ms, i) => setTimeout(() => setStep(i), ms));
    return () => timers.forEach(clearTimeout);
  }, [run]);

  const show = (n: number) => `transition-all duration-500 ${step >= n ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'}`;

  return (
    <div className="relative">
      <div className="overflow-hidden rounded-2xl border border-lagoon-line bg-lagoon-deep shadow-[0_30px_80px_-30px_rgba(4,30,24,0.6)]">
        <div className="flex items-center justify-between border-b border-lagoon-line px-4 py-2.5">
          <span className="font-code text-xs text-lagoon-mist">your-server.js</span>
          <button
            type="button"
            onClick={() => setRun((r) => r + 1)}
            className="rounded-md px-2 py-1 text-xs text-lagoon-mist hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-mint"
          >
            Replay
          </button>
        </div>
        <pre className="overflow-x-auto px-4 py-4 font-code text-[12.5px] leading-6 text-[#D7EDE6]">
          <span className="text-mint">await</span> paylab.payments.create({'{'}
          {'\n'}  amount: <span className="text-[#F5C76B]">4500000</span>, <span className="text-lagoon-mist">{'// ₦45,000 in kobo'}</span>
          {'\n'}  email: <span className="text-[#F5C76B]">&apos;chioma@example.com&apos;</span>,
          {'\n'}  reference: <span className="text-[#F5C76B]">&apos;order_1001&apos;</span>,
          {'\n'}{'}'});
        </pre>
        <div className={`border-t border-lagoon-line px-4 py-4 ${show(1)}`}>
          <p className="text-xs text-lagoon-mist">Customer pays into</p>
          <p className="mt-1 font-code text-2xl font-medium tracking-[0.12em] text-white">99 1234 5678</p>
          <p className="mt-1 text-xs text-lagoon-mist">PayLab Test Bank, expires in 30 minutes</p>
        </div>
        <div className={`border-t border-lagoon-line px-4 py-3 font-code text-[12px] leading-6 ${show(3)}`}>
          <p className="text-[#D7EDE6]">
            <span className="text-mint">POST</span> /webhooks/paylab <span className="text-lagoon-mist">payment.succeeded</span>
          </p>
          <p className="text-[#D7EDE6]">
            <span className="text-mint">200 OK</span> <span className="text-lagoon-mist">signed, delivered in 0.8 s</span>
          </p>
        </div>
        <div className={`border-t border-lagoon-line px-4 py-3 text-[12px] text-lagoon-mist ${show(4)}`}>
          Ledger: bank +₦45,000, your balance +₦44,550, fee ₦450
        </div>
      </div>

      {/* The bank alert the customer sees */}
      <div
        aria-live="polite"
        className={`absolute -right-3 top-[44%] w-64 rounded-2xl bg-white p-4 shadow-[0_20px_50px_-20px_rgba(4,30,24,0.55)] ring-1 ring-black/5 transition-all duration-500 sm:-right-10 ${
          step >= 2 ? 'translate-x-0 opacity-100' : 'translate-x-6 opacity-0'
        }`}
      >
        <p className="flex justify-between text-[11px] font-medium text-ink-soft"><span>Bank app</span><span>now</span></p>
        <p className="mt-1 text-sm font-semibold text-ink">Transfer successful</p>
        <p className="text-sm text-ink">₦45,000.00 to PayLab/Ade Stores</p>
      </div>
    </div>
  );
}
