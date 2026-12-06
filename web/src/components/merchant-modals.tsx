'use client';

import { useState } from 'react';
import { Field, Modal, Notice } from './ui';
import { BANKS } from '@/lib/mock-merchant';
import { naira } from '@/lib/format';

/** Shared "simulated success" panel for forms until the API exists. */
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

export function PayoutModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [step, setStep] = useState<'form' | 'confirm' | 'done'>('form');
  const [amount, setAmount] = useState('');
  const [account, setAccount] = useState('');
  const [bank, setBank] = useState<string>(BANKS[0].name);
  const close = () => {
    setStep('form');
    setAmount('');
    setAccount('');
    onClose();
  };
  const kobo = Math.round(Number(amount || 0) * 100);
  const fee = kobo <= 500_000 ? 1_000 : kobo <= 5_000_000 ? 2_000 : 4_000;

  return (
    <Modal open={open} title="Send a payout" onClose={close}>
      {step === 'form' ? (
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            setStep('confirm');
          }}
        >
          <Field label="Bank">
            <select className="input" value={bank} onChange={(e) => setBank(e.target.value)}>
              {BANKS.map((b) => (
                <option key={b.code}>{b.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Account number" hint={account.length === 10 ? 'Account name: TEST BENEFICIARY (simulated name enquiry)' : '10 digits'}>
            <input className="input" inputMode="numeric" pattern="[0-9]{10}" maxLength={10} required value={account} onChange={(e) => setAccount(e.target.value.replace(/\D/g, ''))} />
          </Field>
          <Field label="Amount (₦)">
            <input className="input" type="number" min={100} step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <Field label="Narration">
            <input className="input" maxLength={60} placeholder="Vendor settlement" />
          </Field>
          <button type="submit" className="btn-primary">
            Continue
          </button>
        </form>
      ) : step === 'confirm' ? (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-ink-soft">Check the details. Payouts cannot be cancelled once sent.</p>
          <dl className="rounded-lg border border-line p-4 text-sm">
            <div className="flex justify-between py-1"><dt className="text-ink-soft">To</dt><dd className="font-medium">TEST BENEFICIARY · {bank} · {account}</dd></div>
            <div className="flex justify-between py-1"><dt className="text-ink-soft">Amount</dt><dd className="font-medium">{naira(kobo)}</dd></div>
            <div className="flex justify-between py-1"><dt className="text-ink-soft">Fee</dt><dd className="font-medium">{naira(fee)}</dd></div>
            <div className="flex justify-between border-t border-line pt-2"><dt className="text-ink-soft">Debited from balance</dt><dd className="font-semibold">{naira(kobo + fee)}</dd></div>
          </dl>
          <Field label="2FA code">
            <input className="input tracking-[0.4em]" inputMode="numeric" maxLength={6} defaultValue="123456" />
          </Field>
          <div className="flex gap-3">
            <button type="button" className="btn-secondary flex-1" onClick={() => setStep('form')}>
              Back
            </button>
            <button type="button" className="btn-primary flex-1" onClick={() => setStep('done')}>
              Send {naira(kobo)}
            </button>
          </div>
        </div>
      ) : (
        <Done title="Payout queued (test mode)" body={`${naira(kobo)} to ${account}. You will get a payout.succeeded webhook when the simulated bank confirms.`} onClose={close} />
      )}
    </Modal>
  );
}

export function VirtualAccountModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [done, setDone] = useState<string | null>(null);
  const [type, setType] = useState<'static' | 'dynamic'>('static');
  const close = () => {
    setDone(null);
    onClose();
  };
  return (
    <Modal open={open} title="New virtual account" onClose={close}>
      {done ? (
        <Done
          title="Account created (test mode)"
          body={
            <>
              PayLab Test Bank · <span className="font-mono">{done}</span>. Use the transfer simulator in Developers to send test money to it.
            </>
          }
          onClose={close}
        />
      ) : (
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            setDone(`99${Math.floor(10_000_000 + Math.random() * 89_999_999)}`);
          }}
        >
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
          <Field label="Customer email">
            <input className="input" type="email" required />
          </Field>
          <Field label="Customer name">
            <input className="input" required />
          </Field>
          {type === 'dynamic' ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Expected amount (₦)">
                <input className="input" type="number" min={100} required />
              </Field>
              <Field label="Expires after">
                <select className="input" defaultValue="30">
                  <option value="15">15 minutes</option>
                  <option value="30">30 minutes</option>
                  <option value="60">1 hour</option>
                  <option value="1440">24 hours</option>
                </select>
              </Field>
            </div>
          ) : (
            <Field label="Customer BVN" hint="Required for static accounts. Test BVN: 22222222222">
              <input className="input" inputMode="numeric" maxLength={11} defaultValue="22222222222" />
            </Field>
          )}
          <button type="submit" className="btn-primary">
            Create account
          </button>
        </form>
      )}
    </Modal>
  );
}

export function PaymentLinkModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [done, setDone] = useState<string | null>(null);
  const [fixed, setFixed] = useState(true);
  const close = () => {
    setDone(null);
    onClose();
  };
  return (
    <Modal open={open} title="Create payment link" onClose={close}>
      {done ? (
        <Done title="Link created (test mode)" body={<span className="font-mono">https://pay.paylab.example/{done}</span>} onClose={close} />
      ) : (
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            const name = (new FormData(e.currentTarget).get('name') as string) || 'link';
            setDone(name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''));
          }}
        >
          <Field label="Link name">
            <input name="name" className="input" required placeholder="Delivery fee, Lagos island" />
          </Field>
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-brand" checked={fixed} onChange={(e) => setFixed(e.target.checked)} />
            Fixed amount
          </label>
          {fixed ? (
            <Field label="Amount (₦)">
              <input className="input" type="number" min={100} required />
            </Field>
          ) : (
            <p className="text-sm text-ink-soft">Customers will enter the amount they want to pay.</p>
          )}
          <Field label="Description (optional)">
            <textarea className="input h-24 py-2" />
          </Field>
          <button type="submit" className="btn-primary">
            Create link
          </button>
        </form>
      )}
    </Modal>
  );
}

export function RefundModal({ open, onClose, reference, max }: { open: boolean; onClose: () => void; reference: string; max: number }) {
  const [done, setDone] = useState(false);
  const [full, setFull] = useState(true);
  const close = () => {
    setDone(false);
    setFull(true);
    onClose();
  };
  return (
    <Modal open={open} title={`Refund ${reference}`} onClose={close}>
      {done ? (
        <Done title="Refund started (test mode)" body="The customer will receive it in their bank account. You will get a refund.processed webhook." onClose={close} />
      ) : (
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            setDone(true);
          }}
        >
          <fieldset className="flex flex-col gap-2 text-sm">
            <legend className="label">Amount</legend>
            <label className="flex items-center gap-3">
              <input type="radio" name="kind" className="accent-brand" checked={full} onChange={() => setFull(true)} />
              Full refund ({naira(max)})
            </label>
            <label className="flex items-center gap-3">
              <input type="radio" name="kind" className="accent-brand" checked={!full} onChange={() => setFull(false)} />
              Partial refund
            </label>
          </fieldset>
          {!full ? (
            <Field label="Refund amount (₦)">
              <input className="input" type="number" min={1} max={max / 100} required />
            </Field>
          ) : null}
          <Field label="Reason">
            <select className="input">
              <option>Customer cancelled order</option>
              <option>Item out of stock</option>
              <option>Duplicate payment</option>
              <option>Other</option>
            </select>
          </Field>
          <button type="submit" className="btn-primary">
            Refund
          </button>
        </form>
      )}
    </Modal>
  );
}
