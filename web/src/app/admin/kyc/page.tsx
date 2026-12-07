'use client';

import { useState } from 'react';
import { Badge, Field, Modal, Notice, PageHeader } from '@/components/ui';
import { Icon } from '@/components/icons';
import { kycQueue, type KycCase } from '@/lib/mock-admin';
import { dateTime } from '@/lib/format';

const checkLabels: [keyof KycCase['checks'], string][] = [
  ['bvn', 'BVN matches owner'],
  ['cac', 'CAC record found'],
  ['id', 'ID document valid'],
  ['address', 'Address verified'],
  ['sanctions', 'Sanctions and PEP clear'],
];

export default function KycPage() {
  const [selected, setSelected] = useState<KycCase | null>(null);
  const [decisions, setDecisions] = useState<Record<string, 'approved' | 'rejected' | 'info'>>({});

  return (
    <>
      <PageHeader title="KYC review" description="Check each business before it can take live payments. Decisions are logged with your name." />
      <Notice kind="info">Sample data. This screen goes live once PayLab has a licensed bank partner and real KYC checks.</Notice>
      <div className="grid gap-4 lg:grid-cols-2">
        {kycQueue.map((k) => {
          const decision = decisions[k.id];
          return (
            <article key={k.id} className="card flex flex-col gap-4 p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold">{k.business}</h2>
                  <p className="text-sm text-ink-soft">{k.type} · submitted {dateTime(k.submittedAt)}</p>
                </div>
                <Badge status={k.risk}>{`${k.risk[0].toUpperCase()}${k.risk.slice(1)} risk`}</Badge>
              </div>
              <ul className="grid gap-2 text-sm sm:grid-cols-2">
                {checkLabels.map(([key, label]) => (
                  <li key={key} className="flex items-center gap-2">
                    <span className={`grid h-5 w-5 place-items-center rounded-full ${k.checks[key] ? 'bg-brand-tint text-brand' : 'bg-bad-bg text-bad-ink'}`}>
                      <Icon name={k.checks[key] ? 'check' : 'close'} size={12} label={k.checks[key] ? 'Passed' : 'Failed'} />
                    </span>
                    {label}
                  </li>
                ))}
              </ul>
              {decision ? (
                <Notice kind={decision === 'approved' ? 'good' : decision === 'rejected' ? 'bad' : 'info'}>
                  {decision === 'approved' ? 'Approved. Merchant can go live (simulated).' : decision === 'rejected' ? 'Rejected. Merchant notified.' : 'More information requested.'}
                </Notice>
              ) : (
                <button type="button" className="btn-secondary self-start" onClick={() => setSelected(k)}>
                  Review documents
                </button>
              )}
            </article>
          );
        })}
      </div>

      <Modal open={!!selected} title={selected ? `Review ${selected.business}` : ''} onClose={() => setSelected(null)}>
        {selected ? (
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              const action = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') as 'approved' | 'rejected' | 'info';
              setDecisions((d) => ({ ...d, [selected.id]: action }));
              setSelected(null);
            }}
          >
            <div>
              <p className="label">Documents</p>
              <ul className="flex flex-col gap-2">
                {selected.documents.map((d) => (
                  <li key={d} className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-sm">
                    {d}
                    <button type="button" className="text-brand hover:underline">View</button>
                  </li>
                ))}
              </ul>
            </div>
            <Field label="Note for the record">
              <textarea className="input h-24 py-2" required placeholder="Why you made this decision" />
            </Field>
            <div className="grid grid-cols-3 gap-3">
              <button type="submit" value="info" className="btn-secondary">Ask for info</button>
              <button type="submit" value="rejected" className="btn-danger">Reject</button>
              <button type="submit" value="approved" className="btn-primary">Approve</button>
            </div>
          </form>
        ) : null}
      </Modal>
    </>
  );
}
