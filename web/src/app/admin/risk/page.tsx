'use client';

import { useState } from 'react';
import { Badge, Field, Modal, Notice, PageHeader, Section } from '@/components/ui';
import { riskAlerts, type RiskAlert } from '@/lib/mock-admin';
import { dateTime } from '@/lib/format';

const rules = [
  ['Payout velocity', 'More than 20 payouts to new beneficiaries in 30 minutes', 'Pause payouts'],
  ['Amount spike', 'Collections over 5x the 30-day daily average', 'Delay settlement 24 hours'],
  ['Sanctions name match', 'Beneficiary or customer close to a watch-list name', 'Hold for compliance'],
  ['Sender name mismatch', 'Transfer sender differs from customer on 10+ payments', 'Flag for review'],
  ['Many failed payments', '15+ failed attempts from one customer in an hour', 'Block customer 1 hour'],
  ['New device login', 'Owner signs in from a new device and city', 'Email confirmation'],
];

export default function RiskPage() {
  const [selected, setSelected] = useState<RiskAlert | null>(null);
  const [status, setStatus] = useState<Record<string, string>>({});

  return (
    <>
      <PageHeader title="Risk and AML" description="Alerts raised by the rules engine. Every decision here is recorded for compliance reporting." />
      <Notice kind="info">Sample data. This screen goes live once PayLab has a licensed bank partner and real KYC checks.</Notice>
      <Section title="Alerts" flush>
        <ul className="divide-y divide-line-soft">
          {riskAlerts.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge status={a.severity}>{a.severity.toUpperCase()}</Badge>
                  <span className="font-medium">{a.rule}</span>
                  <span className="text-sm text-ink-soft">· {a.merchant}</span>
                </div>
                <p className="mt-1 text-sm">{a.detail}</p>
                <p className="mt-1 text-xs text-ink-soft">Auto action: {a.action} · {dateTime(a.createdAt)}</p>
              </div>
              <div className="flex items-center gap-3">
                <Badge status={status[a.id] ?? a.status} />
                {(status[a.id] ?? a.status) !== 'closed' ? (
                  <button type="button" className="btn-secondary btn-sm" onClick={() => setSelected(a)}>Investigate</button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Active rules">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr><th className="th">Rule</th><th className="th">Triggers when</th><th className="th">Automatic action</th></tr></thead>
            <tbody>
              {rules.map(([r, when, act]) => (
                <tr key={r}><td className="td font-medium">{r}</td><td className="td whitespace-normal text-ink-soft">{when}</td><td className="td">{act}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Modal open={!!selected} title={selected ? `${selected.rule}: ${selected.merchant}` : ''} onClose={() => setSelected(null)}>
        {selected ? (
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              const action = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') ?? 'closed';
              setStatus((s) => ({ ...s, [selected.id]: action }));
              setSelected(null);
            }}
          >
            <Notice kind={selected.severity === 'high' ? 'bad' : 'warn'}>{selected.detail}</Notice>
            <Field label="Finding">
              <textarea className="input h-24 py-2" required placeholder="What you checked and what you found" />
            </Field>
            <label className="flex items-center gap-3 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-brand" />
              File a suspicious transaction report (STR) to NFIU
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button type="submit" value="investigating" className="btn-secondary">Keep open</button>
              <button type="submit" value="closed" className="btn-primary">Close alert</button>
            </div>
          </form>
        ) : null}
      </Modal>
    </>
  );
}
