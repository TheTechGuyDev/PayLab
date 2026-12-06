'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Logo, Icon } from '@/components/icons';
import { Field } from '@/components/ui';
import { naira } from '@/lib/format';

type Method = 'transfer' | 'card';
type Stage = 'choose' | 'confirming' | 'otp' | 'success' | 'failed';

function useCountdown(seconds: number, running: boolean) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000);
    return () => clearInterval(t);
  }, [running]);
  return `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
}

function Checkout() {
  const params = useSearchParams();
  const amount = Number(params.get('amount') ?? 4_500_000); // kobo
  const merchant = params.get('merchant') ?? 'Ade Stores Ltd';
  const email = params.get('email') ?? 'buyer@example.com';
  const reference = params.get('reference') ?? 'ADS-20932';
  const callback = params.get('callback');
  const fee = 0; // merchant pays fees by default

  const [method, setMethod] = useState<Method>('transfer');
  const [stage, setStage] = useState<Stage>('choose');
  const [copied, setCopied] = useState(false);
  const account = useMemo(() => `99${(Math.abs(hash(reference)) % 89_999_999) + 10_000_000}`, [reference]);
  const timer = useCountdown(30 * 60, method === 'transfer' && stage === 'choose');

  const confirm = (ok = true) => {
    setStage('confirming');
    setTimeout(() => setStage(ok ? 'success' : 'failed'), 2200);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-3 flex justify-center">
          <span className="rounded-full bg-warn-bg px-3 py-1 text-xs font-medium text-warn-ink">Test mode: no real money moves</span>
        </div>
        <div className="card overflow-hidden">
          <div className="flex items-start justify-between gap-4 border-b border-line p-6">
            <div>
              <p className="text-sm text-ink-soft">{merchant}</p>
              <p className="mt-1 font-display text-3xl font-semibold">{naira(amount + fee)}</p>
              <p className="mt-1 text-xs text-ink-soft">{email}</p>
            </div>
            <span className="rounded-lg bg-canvas px-2 py-1 font-mono text-xs text-ink-soft">{reference}</span>
          </div>

          {stage === 'success' ? (
            <div className="flex flex-col items-center gap-4 p-8 text-center">
              <span className="grid h-14 w-14 place-items-center rounded-full bg-brand-tint text-brand">
                <Icon name="check" size={28} />
              </span>
              <div>
                <h1 className="text-lg font-semibold">Payment successful</h1>
                <p className="mt-1 text-sm text-ink-soft">
                  {naira(amount)} paid to {merchant}. A receipt was sent to {email}.
                </p>
              </div>
              {callback ? (
                <a href={`${callback}${callback.includes('?') ? '&' : '?'}reference=${encodeURIComponent(reference)}`} className="btn-primary w-full">
                  Return to {merchant}
                </a>
              ) : (
                <button type="button" className="btn-secondary w-full" onClick={() => setStage('choose')}>
                  Run another test
                </button>
              )}
            </div>
          ) : stage === 'failed' ? (
            <div className="flex flex-col items-center gap-4 p-8 text-center">
              <span className="grid h-14 w-14 place-items-center rounded-full bg-bad-bg text-bad-ink">
                <Icon name="close" size={28} />
              </span>
              <div>
                <h1 className="text-lg font-semibold">Payment failed</h1>
                <p className="mt-1 text-sm text-ink-soft">The bank declined this payment. No money was taken.</p>
              </div>
              <button type="button" className="btn-primary w-full" onClick={() => setStage('choose')}>
                Try again
              </button>
            </div>
          ) : stage === 'confirming' ? (
            <div className="flex flex-col items-center gap-4 p-10 text-center" role="status" aria-live="polite">
              <span className="h-10 w-10 animate-spin rounded-full border-4 border-brand-tint border-t-brand" aria-hidden />
              <p className="font-medium">Confirming with the bank</p>
              <p className="text-sm text-ink-soft">We only mark a payment successful after the bank confirms it.</p>
            </div>
          ) : (
            <div className="p-6">
              <div role="tablist" aria-label="Payment method" className="mb-5 grid grid-cols-2 gap-2 rounded-lg bg-canvas p-1">
                {(['transfer', 'card'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={method === m}
                    onClick={() => {
                      setMethod(m);
                      setStage('choose');
                    }}
                    className={`h-10 rounded-md text-sm font-medium ${method === m ? 'bg-white shadow-sm' : 'text-ink-soft'}`}
                  >
                    {m === 'transfer' ? 'Bank transfer' : 'Card'}
                  </button>
                ))}
              </div>

              {method === 'transfer' ? (
                <div className="flex flex-col gap-4">
                  <p className="text-sm text-ink-soft">Transfer exactly {naira(amount)} to this account from any bank app.</p>
                  <div className="rounded-lg border border-line p-4">
                    <p className="text-xs text-ink-soft">Bank</p>
                    <p className="font-medium">PayLab Test Bank</p>
                    <p className="mt-3 text-xs text-ink-soft">Account number</p>
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-mono text-2xl font-semibold tracking-wider">{account}</p>
                      <button
                        type="button"
                        className="btn-secondary btn-sm"
                        onClick={() => {
                          navigator.clipboard?.writeText(account);
                          setCopied(true);
                          setTimeout(() => setCopied(false), 1500);
                        }}
                      >
                        <Icon name={copied ? 'check' : 'copy'} size={14} />
                        {copied ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    <p className="mt-3 text-xs text-ink-soft">Account name</p>
                    <p className="font-medium">PayLab/{merchant}</p>
                  </div>
                  <p className="text-center text-sm text-ink-soft">
                    This account expires in <span className="font-mono font-medium text-ink">{timer}</span>
                  </p>
                  <button type="button" className="btn-primary" onClick={() => confirm(true)}>
                    I&apos;ve sent the money
                  </button>
                  <button type="button" className="text-sm text-ink-soft underline" onClick={() => confirm(false)}>
                    Test a failed transfer
                  </button>
                </div>
              ) : stage === 'otp' ? (
                <form
                  className="flex flex-col gap-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    confirm(true);
                  }}
                >
                  <p className="text-sm text-ink-soft">Enter the OTP your bank sent to your phone. Test OTP: 123456.</p>
                  <Field label="OTP">
                    <input className="input tracking-[0.4em]" inputMode="numeric" maxLength={6} required defaultValue="123456" />
                  </Field>
                  <button type="submit" className="btn-primary">
                    Authorise payment
                  </button>
                </form>
              ) : (
                <form
                  className="flex flex-col gap-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const num = String(new FormData(e.currentTarget).get('card') ?? '').replace(/\s/g, '');
                    if (num.endsWith('0002')) confirm(false);
                    else setStage('otp');
                  }}
                >
                  <Field label="Card number" hint="Test cards: 5060 9900 0000 0001 succeeds, 5060 9900 0000 0002 is declined">
                    <input name="card" className="input font-mono" inputMode="numeric" autoComplete="cc-number" required defaultValue="5060 9900 0000 0001" />
                  </Field>
                  <div className="grid grid-cols-2 gap-4">
                    <Field label="Expiry">
                      <input className="input" placeholder="MM/YY" autoComplete="cc-exp" required defaultValue="12/30" />
                    </Field>
                    <Field label="CVV">
                      <input className="input" inputMode="numeric" maxLength={4} autoComplete="cc-csc" required defaultValue="123" />
                    </Field>
                  </div>
                  <button type="submit" className="btn-primary">
                    Pay {naira(amount)}
                  </button>
                  <p className="text-xs text-ink-soft">Card payments are simulated here. Live cards will go through a licensed card processor, so card details never touch PayLab servers.</p>
                </form>
              )}
            </div>
          )}
        </div>
        <div className="mt-5 flex justify-center opacity-80">
          <span className="flex items-center gap-2 text-xs text-ink-soft">
            Secured by <Logo />
          </span>
        </div>
      </div>
    </div>
  );
}

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
      <Checkout />
    </Suspense>
  );
}
