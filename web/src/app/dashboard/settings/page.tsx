'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Badge, DetailRows, Field, Notice, PageHeader, Section, Tabs } from '@/components/ui';
import { DemoBanner, useSession } from '@/components/merchant-session';
import { BANK_OPTIONS } from '@/components/merchant-modals';
import { mutate, useApi } from '@/lib/use-api';
import { errorText } from '@/lib/api';
import type { Summary } from '@/lib/types';

function SettlementTab() {
  const summary = useApi<Summary>('/dashboard/data/test/summary');
  const [msg, setMsg] = useState<{ kind: 'good' | 'bad'; text: string } | null>(null);
  const current = summary.data?.settlement_account;

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setMsg(null);
    try {
      const r = await mutate<{ account_name: string }>('/dashboard/settlement-account', { bank_code: f.get('bank_code'), account_number: f.get('account_number') }, { account_name: 'ADE STORES LTD' }, 'PUT');
      setMsg({ kind: 'good', text: `Saved. Settlements will go to ${r.account_name}.` });
      summary.reload();
    } catch (err) {
      setMsg({ kind: 'bad', text: errorText(err) });
    }
  }

  return (
    <Section title="Settlement account">
      {current ? <p className="mb-4 text-sm">Currently paying to <strong className="font-semibold">{current.account_name}</strong>, {current.account_number}.</p> : <p className="mb-4 text-sm text-ink-soft">No bank account yet. Your money stays in your PayLab balance until you add one.</p>}
      <form className="grid gap-4 md:grid-cols-2" onSubmit={save}>
        <Field label="Bank">
          <select name="bank_code" className="input" defaultValue={current?.bank_code ?? '058'}>
            {BANK_OPTIONS.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
          </select>
        </Field>
        <Field label="Account number" hint="We check the name with the bank before saving.">
          <input name="account_number" className="input" inputMode="numeric" pattern="[0-9]{10}" maxLength={10} required defaultValue={current?.account_number} />
        </Field>
        <div className="md:col-span-2 flex flex-col gap-3">
          {msg ? <Notice kind={msg.kind}>{msg.text}</Notice> : null}
          <div><button type="submit" className="btn-primary">Save account</button></div>
        </div>
      </form>
    </Section>
  );
}

function SecurityTab() {
  const { me, refreshMe } = useSession();
  const [setup, setSetup] = useState<{ secret: string; otpauth_url: string } | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<{ kind: 'good' | 'bad'; text: string } | null>(null);

  useEffect(() => {
    if (setup) QRCode.toDataURL(setup.otpauth_url, { margin: 1, width: 200 }).then(setQr).catch(() => setQr(null));
  }, [setup]);

  async function start() {
    setMsg(null);
    try {
      setSetup(await mutate('/dashboard/2fa/setup', {}, { secret: 'JBSWY3DPEHPK3PXP', otpauth_url: 'otpauth://totp/PayLab:demo?secret=JBSWY3DPEHPK3PXP&issuer=PayLab' }));
    } catch (e) {
      setMsg({ kind: 'bad', text: errorText(e) });
    }
  }

  async function enable(e: React.FormEvent) {
    e.preventDefault();
    try {
      await mutate('/dashboard/2fa/enable', { code }, { two_factor_enabled: true });
      setSetup(null);
      setMsg({ kind: 'good', text: 'Two-factor sign-in is on. You will need a code to sign in and to send payouts.' });
      refreshMe();
    } catch (err) {
      setMsg({ kind: 'bad', text: errorText(err) });
    }
  }

  return (
    <Section title="Two-factor sign-in" action={<Badge status={me.user.two_factor_enabled ? 'active' : 'pending'}>{me.user.two_factor_enabled ? 'On' : 'Off'}</Badge>}>
      {me.user.two_factor_enabled ? (
        <p className="text-sm text-ink-soft">On. You need a code from your authenticator app to sign in and to send payouts.</p>
      ) : setup ? (
        <form className="flex flex-col gap-4" onSubmit={enable}>
          <p className="text-sm">Scan this with Google Authenticator, Authy or 1Password, then enter the 6-digit code.</p>
          {qr ? <img src={qr} alt="QR code for your authenticator app" width={200} height={200} className="rounded-lg border border-line" /> : null}
          <p className="text-sm text-ink-soft">Can&apos;t scan? Enter this key: <code className="font-mono">{setup.secret}</code></p>
          <Field label="Code from the app"><input className="input max-w-[200px] tracking-[0.4em]" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} required /></Field>
          <div><button type="submit" className="btn-primary">Turn on</button></div>
        </form>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-ink-soft">Protect your account and your payouts with a code from your phone.</p>
          <div><button type="button" className="btn-primary" onClick={start}>Set up two-factor sign-in</button></div>
        </div>
      )}
      {msg ? <div className="mt-4"><Notice kind={msg.kind}>{msg.text}</Notice></div> : null}
    </Section>
  );
}

export default function SettingsPage() {
  const { me } = useSession();
  const [tab, setTab] = useState('business');
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('tab');
    if (t) setTab(t);
  }, []);

  return (
    <>
      <PageHeader title="Settings" description="Your business, settlement account and security." />
      <DemoBanner />
      <Tabs tabs={[{ id: 'business', label: 'Business' }, { id: 'settlement', label: 'Settlement' }, { id: 'security', label: 'Security' }]} active={tab} onChange={setTab} />
      {tab === 'business' ? (
        <Section title="Business profile">
          <DetailRows
            rows={[
              ['Business name', me.business.name],
              ['Industry', me.business.industry.replace(/_/g, ' ')],
              ['Status', <Badge key="s" status={me.business.status} />],
              ['Verification tier', `Tier ${me.business.kyc_tier}`],
              ['Owner', `${me.user.first_name} ${me.user.last_name} (${me.user.email})`],
              ['Business ID', <span key="id" className="font-mono text-xs">{me.business.id}</span>],
            ]}
          />
          <p className="mt-4 text-sm text-ink-soft">Business verification (CAC, directors&apos; BVN, address) opens before live mode. Until then, test mode needs none.</p>
        </Section>
      ) : tab === 'settlement' ? (
        <SettlementTab />
      ) : (
        <SecurityTab />
      )}
    </>
  );
}
