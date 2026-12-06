'use client';

import { useState } from 'react';

/** Bank-transfer collection fee for one payment, in naira, using each provider's published Nigerian rate. */
const providers = [
  { name: 'PayLab', fee: (n: number) => Math.min(n * 0.01, 1000), note: '1%, capped at ₦1,000' },
  { name: 'Paystack', fee: (n: number) => Math.min(n * 0.015 + (n < 2500 ? 0 : 100), 2000), note: '1.5% + ₦100, capped at ₦2,000' },
  { name: 'Bachs', fee: (n: number) => Math.min(n * 0.015, 2000), note: '1.5%, capped at ₦2,000' },
  { name: 'Flutterwave', fee: (n: number) => Math.min(n * 0.02, 2000), note: '2%, capped at ₦2,000 (as reported)' },
];

const fmt = (n: number) => `₦${n.toLocaleString('en-NG', { maximumFractionDigits: 2 })}`;

export function FeeCalculator() {
  const [amount, setAmount] = useState('45000');
  const [monthly, setMonthly] = useState('200');
  const n = Math.max(0, Number(amount) || 0);
  const count = Math.max(0, Number(monthly) || 0);
  const rows = providers.map((p) => ({ ...p, value: p.fee(n) }));
  const ours = rows[0].value;
  const worst = Math.max(...rows.map((r) => r.value));

  return (
    <div className="grid gap-8 rounded-3xl border border-line bg-white p-6 sm:p-10 lg:grid-cols-[0.8fr_1.2fr]">
      <div className="flex flex-col gap-5">
        <label className="block">
          <span className="label">Payment amount (₦)</span>
          <input className="input h-12 font-brick text-xl font-bold" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
        </label>
        <label className="block">
          <span className="label">Payments per month</span>
          <input className="input h-12" inputMode="numeric" value={monthly} onChange={(e) => setMonthly(e.target.value.replace(/\D/g, ''))} />
        </label>
        <p className="rounded-xl bg-sand p-4 text-sm leading-6" aria-live="polite">
          With PayLab you keep <strong className="font-semibold">{fmt((worst - ours) * count)}</strong> more each month than with the most expensive option below.
        </p>
      </div>
      <table className="w-full self-start">
        <caption className="sr-only">Fee on one bank transfer payment of {fmt(n)}</caption>
        <thead>
          <tr>
            <th className="th">Provider</th>
            <th className="th">Published rate</th>
            <th className="th text-right">Fee</th>
            <th className="th text-right">Per month</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.name} className={i === 0 ? 'bg-brand-tint/60' : ''}>
              <td className={`td ${i === 0 ? 'font-semibold' : ''}`}>{r.name}</td>
              <td className="td whitespace-normal text-ink-soft">{r.note}</td>
              <td className="td text-right font-medium">{fmt(r.value)}</td>
              <td className="td text-right">{fmt(r.value * count)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
