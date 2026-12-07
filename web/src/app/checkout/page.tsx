'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Logo, Icon } from '@/components/icons';
import { Field } from '@/components/ui';
import { api, errorText } from '@/lib/api';
import { naira } from '@/lib/format';

/** What GET /checkout/payments/:id returns. */
interface View {
  id: string;
  merchant: string;
  reference: string;
  amount: number;
  email: string;
  status: string;
  mode: 'test' | 'live';
  callback_url: string | null;
  expires_at: string | null;
  bank_transfer: { account_number: string; account_name: string; bank_name: string } | null;
}

type Method = 'transfer' | 'card';
type Stage = 'choose' | 'confirming' | 'otp' | 'success' | 'failed';

const DEMO: View = {
  id: 'demo', merchant: 'Ade Stores Ltd', reference: 'ADS-20932', amount: 4_500_000, email: 'b***@example.com', status: 'pending', mode: 'test', callback_url: null,
  expires_at: null, bank_transfer: { account_number: '9912345678', account_name: 'PayLab/Ade Stores Ltd', bank_name: 'PayLab Test Bank' },
};

function useCountdown(until: string | null, running: boolean) {
  const target = until ? Date.parse(until) : Date.now() + 30 * 60_000;
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);
  const left = Math.max(0, Math.floor((target - now) / 1000));
  return { text: `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`, expired: left === 0 };
}

function returnUrl(v: View) {
  if (!v.callback_url) return null;
  return `${v.callback_url}${v.callback_url.includes('?') ? '&' : '?'}reference=${encodeURIComponent(v.reference)}`;
}

function Checkout() {
  const params = useSearchParams();
  const paymentId = params.get('payment');
  const demo = !paymentId;
  const [view, setView] = useState<View | null>(demo ? DEMO : null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [method, setMethod] = useState<Method>('transfer');
  const [stage, setStage] = useState<Stage>('choose');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!paymentId) return null;
    const v = await api<View>(`/checkout/payments/${paymentId}`, { auth: false });
    setView(v);
    return v;
  }, [paymentId]);

  useEffect(() => {
    if (!paymentId) return;
    load()
      .then((v) => {
        if (!v) return;
        if (['succeeded', 'partially_refunded', 'refunded'].includes(v.status)) setStage('success');
        else if (['failed', 'expired'].includes(v.status)) setStage('failed');
      })
      .catch((e) => setLoadError(errorText(e)));
  }, [paymentId, load]);

  // Poll until the bank confirms, so the page updates on its own when the transfer lands.
  useEffect(() => {
    if (demo || !view || stage !== 'choose') return;
    const t = setInterval(() => load().then((v) => v?.status === 'succeeded' && setStage('success')).catch(() => undefined), 5000);
    return () => clearInterval(t);
  }, [demo, view, stage, load]);

  // After success, send the customer back to the merchant automatically (apps and stores wait for this).
  useEffect(() => {
    if (demo || stage !== 'success' || !view) return;
    const back = returnUrl(view);
    if (!back) return;
    const t = setTimeout(() => window.location.assign(back), 3000);
    return () => clearTimeout(t);
  }, [demo, stage, view]);

  const timer = useCountdown(view?.expires_at ?? null, method === 'transfer' && stage === 'choose');

  async function simulate(outcome: 'paid' | 'failed', channel: 'bank_transfer' | 'card') {
    setError(null);
    setStage('confirming');
    if (demo) {
      setTimeout(() => setStage(outcome === 'paid' ? 'success' : 'failed'), 1800);
      return;
    }
    try {
      const v = await api<View>(`/checkout/payments/${paymentId}/simulate`, { method: 'POST', auth: false, body: { outcome, channel } });
      setView(v);
      if (v.status === 'succeeded') setStage('success');
      else if (v.status === 'processing') {
        // Simulated bank delay: check again until it resolves.
        const poll = setInterval(async () => {
          const next = await load().catch(() => null);
          if (next && next.status !== 'processing') {
            clearInterval(poll);
            setStage(next.status === 'succeeded' ? 'success' : 'failed');
          }
        }, 5000);
      } else setStage('failed');
    } catch (e) {
      setError(errorText(e));
      setStage('choose');
    }
  }

  if (loadError) {
    return (
      <div className="card w-full max-w-md p-8 text-center">
        <h1 className="text-lg font-semibold">This payment page is not available</h1>
        <p className="mt-2 text-sm text-ink-soft">{loadError}</p>
      </div>
    );
  }
  if (!view) return <div className="card h-96 w-full max-w-md" aria-busy="true" />;

  const back = returnUrl(view);
  const account = view.bank_transfer?.account_number ?? '';

  return (
    <div className="w-full max-w-md">
      {view.mode === 'test' ? (
        <div className="mb-3 flex justify-center">
          <span className="rounded-full bg-warn-bg px-3 py-1 text-xs font-medium text-warn-ink">Test mode: no real money moves</span>
        </div>
      ) : null}
      <div className="card overflow-hidden">
        <div className="flex items-start justify-between gap-4 border-b border-line p-6">
          <div>
            <p className="text-sm text-ink-soft">{view.merchant}</p>
            <p className="mt-1 font-display text-3xl font-semibold">{naira(view.amount)}</p>
            <p className="mt-1 text-xs text-ink-soft">{view.email}</p>
          </div>
          <span className="max-w-[45%] truncate rounded-lg bg-canvas px-2 py-1 font-mono text-xs text-ink-soft">{view.reference}</span>
        </div>

        {stage === 'success' ? (
          <div className="flex flex-col items-center gap-4 p-8 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-brand-tint text-brand"><Icon name="check" size={28} /></span>
            <div>
              <h1 className="text-lg font-semibold">Payment successful</h1>
              <p className="mt-1 text-sm text-ink-soft">{naira(view.amount)} paid to {view.merchant}.</p>
            </div>
            {back ? (
              <>
                <a href={back} className="btn-primary w-full">Return to {view.merchant}</a>
                <p className="text-xs text-ink-soft" aria-live="polite">Taking you back automatically.</p>
              </>
            ) : demo ? (
              <button type="button" className="btn-secondary w-full" onClick={() => setStage('choose')}>Run another test</button>
            ) : (
              <p className="text-sm text-ink-soft">You can close this page.</p>
            )}
          </div>
        ) : stage === 'failed' ? (
          <div className="flex flex-col items-center gap-4 p-8 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-bad-bg text-bad-ink"><Icon name="close" size={28} /></span>
            <div>
              <h1 className="text-lg font-semibold">{view.status === 'expired' ? 'This payment has expired' : 'Payment failed'}</h1>
              <p className="mt-1 text-sm text-ink-soft">No money was taken. Go back to {view.merchant} to try again.</p>
            </div>
            {back ? <a href={back} className="btn-primary w-full">Return to {view.merchant}</a> : demo ? <button type="button" className="btn-primary w-full" onClick={() => setStage('choose')}>Try again</button> : null}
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
                <button key={m} type="button" role="tab" aria-selected={method === m} onClick={() => { setMethod(m); setStage('choose'); }} className={`h-10 rounded-md text-sm font-medium ${method === m ? 'bg-white shadow-sm' : 'text-ink-soft'}`}>
                  {m === 'transfer' ? 'Bank transfer' : 'Card'}
                </button>
              ))}
            </div>
            {error ? <p className="mb-4 rounded-lg bg-bad-bg px-3 py-2 text-sm text-bad-ink">{error}</p> : null}

            {method === 'transfer' ? (
              <div className="flex flex-col gap-4">
                <p className="text-sm text-ink-soft">Transfer exactly {naira(view.amount)} to this account from any bank app.</p>
                <div className="rounded-lg border border-line p-4">
                  <p className="text-xs text-ink-soft">Bank</p>
                  <p className="font-medium">{view.bank_transfer?.bank_name}</p>
                  <p className="mt-3 text-xs text-ink-soft">Account number</p>
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-mono text-2xl font-semibold tracking-wider">{account}</p>
                    <button type="button" className="btn-secondary btn-sm" onClick={() => { navigator.clipboard?.writeText(account); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
                      <Icon name={copied ? 'check' : 'copy'} size={14} />
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <p className="mt-3 text-xs text-ink-soft">Account name</p>
                  <p className="font-medium">{view.bank_transfer?.account_name}</p>
                </div>
                <p className="text-center text-sm text-ink-soft">
                  {timer.expired ? 'This account has expired.' : <>This account expires in <span className="font-mono font-medium text-ink">{timer.text}</span></>}
                </p>
                {view.mode === 'test' ? (
                  <>
                    <button type="button" className="btn-primary" disabled={timer.expired} onClick={() => simulate('paid', 'bank_transfer')}>I&apos;ve sent the money</button>
                    <button type="button" className="text-sm text-ink-soft underline" onClick={() => simulate('failed', 'bank_transfer')}>Test a failed transfer</button>
                  </>
                ) : (
                  <p className="text-center text-sm text-ink-soft">This page updates by itself once your transfer arrives.</p>
                )}
              </div>
            ) : view.mode === 'live' ? (
              <p className="text-sm text-ink-soft">Card payments are not available yet. Please pay by bank transfer.</p>
            ) : stage === 'otp' ? (
              <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); simulate('paid', 'card'); }}>
                <p className="text-sm text-ink-soft">Enter the OTP your bank sent to your phone. Test OTP: 123456.</p>
                <Field label="OTP"><input className="input tracking-[0.4em]" inputMode="numeric" maxLength={6} required defaultValue="123456" /></Field>
                <button type="submit" className="btn-primary">Authorise payment</button>
              </form>
            ) : (
              <form
                className="flex flex-col gap-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  const num = String(new FormData(e.currentTarget).get('card') ?? '').replace(/\s/g, '');
                  if (num.endsWith('0002')) simulate('failed', 'card');
                  else setStage('otp');
                }}
              >
                <Field label="Card number" hint="Test cards: 5060 9900 0000 0001 succeeds, 5060 9900 0000 0002 is declined">
                  <input name="card" className="input font-mono" inputMode="numeric" autoComplete="cc-number" required defaultValue="5060 9900 0000 0001" />
                </Field>
                <div className="grid grid-cols-2 gap-4">
                  <Field label="Expiry"><input className="input" placeholder="MM/YY" autoComplete="cc-exp" required defaultValue="12/30" /></Field>
                  <Field label="CVV"><input className="input" inputMode="numeric" maxLength={4} autoComplete="cc-csc" required defaultValue="123" /></Field>
                </div>
                <button type="submit" className="btn-primary">Pay {naira(view.amount)}</button>
                <p className="text-xs text-ink-soft">Card payments are simulated. Live cards will go through a licensed card processor, so card details never touch PayLab servers.</p>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-canvas px-4 py-10">
      <Suspense fallback={<div className="card h-96 w-full max-w-md" />}>
        <Checkout />
      </Suspense>
      <span className="flex items-center gap-2 text-xs text-ink-soft opacity-80">Secured by <Logo /></span>
    </div>
  );
}
