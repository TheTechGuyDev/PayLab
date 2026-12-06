'use client';

import { useState } from 'react';
import { Badge, Field, Notice, PageHeader, Section, Tabs } from '@/components/ui';
import { BANKS, business } from '@/lib/mock-merchant';

export default function SettingsPage() {
  const [tab, setTab] = useState('business');
  const [saved, setSaved] = useState(false);
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <>
      <PageHeader title="Settings" description="Your business profile, settlement account, verification and security." />
      <Tabs
        tabs={[
          { id: 'business', label: 'Business' },
          { id: 'settlement', label: 'Settlement' },
          { id: 'kyc', label: 'Verification' },
          { id: 'security', label: 'Security' },
          { id: 'notifications', label: 'Notifications' },
        ]}
        active={tab}
        onChange={setTab}
      />
      {saved ? <Notice kind="good">Saved (test mode).</Notice> : null}

      {tab === 'business' ? (
        <Section title="Business profile">
          <form className="grid gap-4 md:grid-cols-2" onSubmit={save}>
            <Field label="Business name"><input className="input" defaultValue={business.name} /></Field>
            <Field label="Category"><input className="input" defaultValue={business.category} /></Field>
            <Field label="Support email"><input className="input" type="email" defaultValue={business.email} /></Field>
            <Field label="Support phone"><input className="input" defaultValue="+234 801 234 5678" /></Field>
            <Field label="Name customers see on bank transfers" hint="Shown as PayLab/<this name> on virtual accounts.">
              <input className="input" defaultValue="Ade Stores" maxLength={30} />
            </Field>
            <Field label="Website or app link"><input className="input" defaultValue="https://adestores.example" /></Field>
            <div className="md:col-span-2"><button type="submit" className="btn-primary">Save changes</button></div>
          </form>
        </Section>
      ) : null}

      {tab === 'settlement' ? (
        <Section title="Settlement account">
          <form className="grid gap-4 md:grid-cols-2" onSubmit={save}>
            <Field label="Bank">
              <select className="input" defaultValue={business.settlementBank}>
                {BANKS.map((b) => <option key={b.code}>{b.name}</option>)}
              </select>
            </Field>
            <Field label="Account number" hint="Name must match your verified business name.">
              <input className="input" defaultValue={business.settlementAccount} inputMode="numeric" maxLength={10} />
            </Field>
            <Field label="Schedule">
              <select className="input" defaultValue="same-day">
                <option value="same-day">Same day (6:00 pm)</option>
                <option value="next-day">Next business day</option>
                <option value="weekly">Weekly (Friday)</option>
              </select>
            </Field>
            <Field label="Daily payout limit (₦)"><input className="input" type="number" defaultValue={5000000} /></Field>
            <div className="md:col-span-2">
              <Notice kind="info">Changing the settlement account needs the owner&apos;s 2FA code and a second approver. Payouts pause for 24 hours after a change.</Notice>
            </div>
            <div className="md:col-span-2"><button type="submit" className="btn-primary">Request change</button></div>
          </form>
        </Section>
      ) : null}

      {tab === 'kyc' ? (
        <Section title="Business verification" action={<Badge status="successful">{business.kycTier}</Badge>}>
          <ul className="divide-y divide-line-soft text-sm">
            {[
              ['Owner BVN', 'Verified'],
              ['CAC registration (RC number)', 'Verified'],
              ['Directors’ IDs', 'Verified'],
              ['Proof of address', 'Verified'],
              ['Sanctions and PEP screening', 'Clear'],
            ].map(([k, v]) => (
              <li key={k} className="flex justify-between py-3">
                <span>{k}</span>
                <Badge status="successful">{v}</Badge>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-ink-soft">Tier 1: ₦300,000 daily collections. Tier 2: ₦5m. Tier 3: no fixed limit, monitored.</p>
        </Section>
      ) : null}

      {tab === 'security' ? (
        <div className="flex flex-col gap-4">
          <Section title="Two-factor authentication" action={<Badge status="active">On</Badge>}>
            <p className="text-sm text-ink-soft">Required for the owner and anyone who can move money. Uses any authenticator app.</p>
          </Section>
          <Section title="Payout approvals">
            <form className="grid gap-4 md:grid-cols-2" onSubmit={save}>
              <Field label="Second approval needed above (₦)"><input className="input" type="number" defaultValue={1000000} /></Field>
              <Field label="New beneficiary cool-off">
                <select className="input" defaultValue="1h">
                  <option value="0">None</option>
                  <option value="1h">1 hour</option>
                  <option value="24h">24 hours</option>
                </select>
              </Field>
              <div className="md:col-span-2"><button type="submit" className="btn-primary">Save</button></div>
            </form>
          </Section>
          <Section title="Active sessions">
            <ul className="divide-y divide-line-soft text-sm">
              <li className="flex justify-between py-3"><span>Chrome on Windows · Lagos</span><span className="text-brand">This device</span></li>
              <li className="flex justify-between py-3"><span>Safari on iPhone · Lagos</span><button type="button" className="text-bad-ink hover:underline">Sign out</button></li>
            </ul>
          </Section>
        </div>
      ) : null}

      {tab === 'notifications' ? (
        <Section title="Email me when">
          <form className="flex flex-col gap-3 text-sm" onSubmit={save}>
            {['A payment succeeds', 'A payout fails or is reversed', 'Settlement is sent', 'A refund is processed', 'Someone signs in from a new device'].map((n, i) => (
              <label key={n} className="flex items-center gap-3">
                <input type="checkbox" className="h-4 w-4 accent-brand" defaultChecked={i !== 0} />
                {n}
              </label>
            ))}
            <div><button type="submit" className="btn-primary mt-2">Save</button></div>
          </form>
        </Section>
      ) : null}
    </>
  );
}
