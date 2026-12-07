'use client';

import { useEffect, useState } from 'react';
import { CopyField, Field, Modal, Notice } from './ui';
import { useSession } from './merchant-session';
import { mutate } from '@/lib/use-api';
import { api, errorText, session } from '@/lib/api';
import { naira } from '@/lib/format';
import type { PaymentLink, Payout, Refund, VirtualAccount } from '@/lib/types';

export const BANK_OPTIONS = [
  ['044', 'Access Bank'], ['050', 'Ecobank'], ['070', 'Fidelity Bank'], ['011', 'First Bank'], ['214', 'FCMB'],
  ['058', 'GTBank'], ['082', 'Keystone Bank'], ['101', 'Providus Bank'], ['076', 'Polaris Bank'], ['221', 'Stanbic IBTC'],
  ['232', 'Sterling Bank'], ['032', 'Union Bank'], ['033', 'UBA'], ['035', 'Wema Bank'], ['057', 'Zenith Bank'], ['999', 'PayLab Test Bank'],
] as const;

const payoutFee = (kobo: number) => (kobo <= 500_000 ? 1_000 : kobo <= 5_000_000 ? 2_000 : 4_000);
const newRef = (prefix: string) => `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

function Done({ title, body, onClose }: { title: string; body: React.ReactNode; onClose: () => void }) {
  return (
    <div className="flex flex-col gap-4">
      <Notice kind="good">
        <strong className="font-semibold">{title}</strong>
        <div className="mt-1">{body}</div>
      </Notice>
      <button type="button" className="btn-primary" onClick={onClose}>
        Done
      </button>
    </div>
  );
}

/* ---------------- Payouts ---------------- */

export function PayoutModal({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone?: () => void }) {
  const { base, me } = useSession();
  const [step, setStep] = useState<'form' | 'confirm' | 'done'>('form');
  const [bank, setBank] = useState('058');
  const [account, setAccount] = useState('');
  const [name, setName] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [narration, setNarration] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Payout | null>(null);
  const [reference, setReference] = useState(() => newRef('po'));

  useEffect(() => {
    setName(null);
    setNameError(null);
    if (account.length !== 10) return;
    if (session.isDemo()) {
      setName('TEST BENEFICIARY');
      return;
    }
    api<{ account_name: string }>(`${base}/accounts/resolve`, { method: 'POST', body: { bank_code: bank, account_number: account } })
      .then((r) => setName(r.account_name))
      .catch((e) => setNameError(errorText(e)));
  }, [account, bank, base]);

  const close = () => {
    setStep('form');
    setAccount('');
    setAmount('');
    setCode('');
    setError(null);
    setResult(null);
    setReference(newRef('po'));
    onClose();
  };
  const kobo = Math.round(Number(amount || 0) * 100);
  const fee = payoutFee(kobo);

  async function send() {
    setBusy(true);
    setError(null);
    try {
      const body = { amount: kobo, bank_code: bank, account_number: account, reference, narration: narration || undefined, code: me.user.two_factor_enabled ? code : undefined };
      const demo: Payout = { id: 'po_demo', reference, purpose: 'transfer', amount: kobo, fee, status: 'succeeded', recipient: { bank_code: bank, account_number: account, account_name: name ?? '' }, narration, failure_reason: null, created_at: new Date().toISOString(), completed_at: new Date().toISOString() };
      setResult(await mutate<Payout>(`${base}/payouts`, body, demo));
      setStep('done');
      onDone?.();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} title="Send a payout" onClose={close}>
      {step === 'form' ? (
        <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (name) setStep('confirm'); }}>
          <Field label="Bank">
            <select className="input" value={bank} onChange={(e) => setBank(e.target.value)}>
              {BANK_OPTIONS.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
            </select>
          </Field>
          <Field label="Account number" hint={name ? `Account name: ${name}` : nameError ?? 'Test: 0000000001 resolves, 0000000009 is not found.'}>
            <input className="input" inputMode="numeric" pattern="[0-9]{10}" maxLength={10} required value={account} onChange={(e) => setAccount(e.target.value.replace(/\D/g, ''))} />
          </Field>
          <Field label="Amount (₦)" hint="Test: amounts ending in .01 fail, .02 take a minute.">
            <input className="input" type="number" min={100} step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <Field label="Narration (optional)">
            <input className="input" maxLength={60} value={narration} onChange={(e) => setNarration(e.target.value)} placeholder="Vendor settlement" />
          </Field>
          <button type="submit" className="btn-primary" disabled={!name}>Continue</button>
        </form>
      ) : step === 'confirm' ? (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-ink-soft">Check the details. A payout can&apos;t be cancelled once it&apos;s sent.</p>
          <dl className="rounded-lg border border-line p-4 text-sm">
            <div className="flex justify-between gap-4 py-1"><dt className="text-ink-soft">To</dt><dd className="text-right font-medium">{name}, {account}</dd></div>
            <div className="flex justify-between py-1"><dt className="text-ink-soft">Amount</dt><dd className="font-medium">{naira(kobo)}</dd></div>
            <div className="flex justify-between py-1"><dt className="text-ink-soft">Fee</dt><dd className="font-medium">{naira(fee)}</dd></div>
            <div className="flex justify-between border-t border-line pt-2"><dt className="text-ink-soft">Taken from your balance</dt><dd className="font-semibold">{naira(kobo + fee)}</dd></div>
          </dl>
          {me.user.two_factor_enabled ? (
            <Field label="2FA code">
              <input className="input tracking-[0.4em]" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoComplete="one-time-code" />
            </Field>
          ) : null}
          {error ? <Notice kind="bad">{error}</Notice> : null}
          <div className="flex gap-3">
            <button type="button" className="btn-secondary flex-1" onClick={() => setStep('form')}>Back</button>
            <button type="button" className="btn-primary flex-1" disabled={busy} onClick={send}>{busy ? 'Sending' : `Send ${naira(kobo)}`}</button>
          </div>
        </div>
      ) : (
        <Done
          title={result?.status === 'succeeded' ? 'Payout sent' : result?.status === 'failed' ? 'The bank declined this payout' : 'Payout is on its way'}
          body={result?.status === 'failed' ? 'Your balance has been refunded in full.' : `${naira(kobo)} to ${name}. Reference ${reference}.`}
          onClose={close}
        />
      )}
    </Modal>
  );
}

/* ---------------- Virtual accounts ---------------- */

export function VirtualAccountModal({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone?: () => void }) {
  const { base } = useSession();
  const [type, setType] = useState<'static' | 'dynamic'>('static');
  const [done, setDone] = useState<VirtualAccount | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const close = () => {
    setDone(null);
    setError(null);
    onClose();
  };

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body =
      type === 'static'
        ? { type, customer: { email: f.get('email'), name: f.get('name'), bvn: f.get('bvn') } }
        : { type, customer: { email: f.get('email'), name: f.get('name') }, amount: Math.round(Number(f.get('amount')) * 100), expires_in: Number(f.get('expires_in')) };
    setBusy(true);
    setError(null);
    try {
      const demo: VirtualAccount = { id: 'va_demo', type, account_number: '9912345678', account_name: `PayLab/Demo - ${f.get('name')}`, bank_name: 'PayLab Test Bank', reference: null, total_received: 0, status: 'active', created_at: new Date().toISOString() };
      setDone(await mutate<VirtualAccount>(`${base}/virtual-accounts`, body, demo));
      onDone?.();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} title="New virtual account" onClose={close}>
      {done ? (
        <Done title="Account created" body={<>{done.bank_name}, <span className="font-mono">{done.account_number}</span>. Send test money to it from Developers, Simulator.</>} onClose={close} />
      ) : (
        <form className="flex flex-col gap-4" onSubmit={submit}>
          <fieldset>
            <legend className="label">Account type</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {(['static', 'dynamic'] as const).map((t) => (
                <label key={t} className={`cursor-pointer rounded-lg border p-3 text-sm ${type === t ? 'border-brand bg-brand-tint/50' : 'border-line'}`}>
                  <input type="radio" name="type" className="sr-only" checked={type === t} onChange={() => setType(t)} />
                  <span className="block font-medium capitalize">{t}</span>
                  <span className="text-ink-soft">{t === 'static' ? 'One number per customer, reused forever.' : 'One number per payment, expires.'}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <Field label="Customer email"><input name="email" className="input" type="email" required /></Field>
          <Field label="Customer name"><input name="name" className="input" required /></Field>
          {type === 'dynamic' ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Expected amount (₦)"><input name="amount" className="input" type="number" min={100} required /></Field>
              <Field label="Expires after">
                <select name="expires_in" className="input" defaultValue="1800">
                  <option value="900">15 minutes</option>
                  <option value="1800">30 minutes</option>
                  <option value="3600">1 hour</option>
                  <option value="86400">24 hours</option>
                </select>
              </Field>
            </div>
          ) : (
            <Field label="Customer BVN" hint="Test BVN: 22222222222">
              <input name="bvn" className="input" inputMode="numeric" pattern="[0-9]{11}" maxLength={11} defaultValue="22222222222" required />
            </Field>
          )}
          {error ? <Notice kind="bad">{error}</Notice> : null}
          <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'Creating' : 'Create account'}</button>
        </form>
      )}
    </Modal>
  );
}

/* ---------------- Payment links ---------------- */

export function PaymentLinkModal({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone?: () => void }) {
  const { base } = useSession();
  const [fixed, setFixed] = useState(true);
  const [done, setDone] = useState<PaymentLink | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const close = () => {
    setDone(null);
    setError(null);
    onClose();
  };

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body = { name: String(f.get('name')), amount: fixed ? Math.round(Number(f.get('amount')) * 100) : undefined, description: String(f.get('description') || '') || undefined };
    setBusy(true);
    setError(null);
    try {
      const demo: PaymentLink = { id: 'pl_demo', slug: 'ankara-gown', name: body.name, description: null, amount: body.amount ?? null, active: true, payments: 0, collected: 0, created_at: new Date().toISOString() };
      setDone(await mutate<PaymentLink>(`${base}/payment-links`, body, demo));
      onDone?.();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} title="Create payment link" onClose={close}>
      {done ? (
        <div className="flex flex-col gap-4">
          <Notice kind="good">Link created. Share it anywhere: WhatsApp, Instagram, email.</Notice>
          <CopyField label="Link" value={paymentLinkUrl(done.slug)} />
          <button type="button" className="btn-primary" onClick={close}>Done</button>
        </div>
      ) : (
        <form className="flex flex-col gap-4" onSubmit={submit}>
          <Field label="Link name"><input name="name" className="input" required minLength={2} placeholder="Delivery fee, Lagos island" /></Field>
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-brand" checked={fixed} onChange={(e) => setFixed(e.target.checked)} />
            Fixed amount
          </label>
          {fixed ? <Field label="Amount (₦)"><input name="amount" className="input" type="number" min={100} required /></Field> : <p className="text-sm text-ink-soft">Customers will enter the amount they want to pay.</p>}
          <Field label="Description (optional)"><textarea name="description" className="input h-24 py-2" maxLength={500} /></Field>
          {error ? <Notice kind="bad">{error}</Notice> : null}
          <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'Creating' : 'Create link'}</button>
        </form>
      )}
    </Modal>
  );
}

export function paymentLinkUrl(slug: string) {
  return `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/pay/?link=${slug}`;
}

/* ---------------- Refunds ---------------- */

export function RefundModal({ open, onClose, payment, max, onDone }: { open: boolean; onClose: () => void; payment: string; max: number; onDone?: () => void }) {
  const { base } = useSession();
  const [full, setFull] = useState(true);
  const [done, setDone] = useState<Refund | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const close = () => {
    setDone(null);
    setFull(true);
    setError(null);
    onClose();
  };

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const amount = full ? undefined : Math.round(Number(f.get('amount')) * 100);
    setBusy(true);
    setError(null);
    try {
      const demo: Refund = { id: 'rf_demo', payment, amount: amount ?? max, reason: String(f.get('reason')), status: 'processed', created_at: new Date().toISOString() };
      setDone(await mutate<Refund>(`${base}/refunds`, { payment, amount, reason: f.get('reason') }, demo));
      onDone?.();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} title="Refund this payment" onClose={close}>
      {done ? (
        <Done title={done.status === 'processed' ? 'Refund sent' : 'Refund started'} body={`${naira(done.amount)} is on its way back to the customer's bank account.`} onClose={close} />
      ) : (
        <form className="flex flex-col gap-4" onSubmit={submit}>
          <fieldset className="flex flex-col gap-2 text-sm">
            <legend className="label">Amount</legend>
            <label className="flex items-center gap-3"><input type="radio" name="kind" className="accent-brand" checked={full} onChange={() => setFull(true)} />Full refund ({naira(max)})</label>
            <label className="flex items-center gap-3"><input type="radio" name="kind" className="accent-brand" checked={!full} onChange={() => setFull(false)} />Part refund</label>
          </fieldset>
          {!full ? <Field label="Refund amount (₦)"><input name="amount" className="input" type="number" min={1} max={max / 100} step="0.01" required /></Field> : null}
          <Field label="Reason">
            <select name="reason" className="input">
              <option>Customer cancelled order</option>
              <option>Item out of stock</option>
              <option>Duplicate payment</option>
              <option>Other</option>
            </select>
          </Field>
          {error ? <Notice kind="bad">{error}</Notice> : null}
          <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'Refunding' : 'Refund'}</button>
        </form>
      )}
    </Modal>
  );
}
