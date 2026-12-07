'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Badge, CopyField, DataTable, Field, Notice, PageHeader, Section, Tabs, type Column } from '@/components/ui';
import { DemoBanner, LoadState, useSession } from '@/components/merchant-session';
import { mutate, useApi } from '@/lib/use-api';
import { API_URL, errorText } from '@/lib/api';
import type { Page, Payment, VirtualAccount } from '@/lib/types';
import { naira, timeOnly } from '@/lib/format';

interface Key { id: string; mode: string; kind: 'public' | 'secret'; display: string; ip_allowlist: string[]; last_used_at: string | null }
interface Endpoint { id: string; mode: string; url: string; events: string[]; active: boolean }
interface Delivery { id: string; event: string; status: string; http_status: number | null; attempts: number; last_error: string | null; created_at: string }
interface Log { id: string; method: string; path: string; status: number; duration_ms: number; created_at: string }

const logColumns: Column<Log>[] = [
  { key: 'method', header: 'Method', render: (l) => <span className="font-mono text-xs font-semibold">{l.method}</span> },
  { key: 'path', header: 'Endpoint', render: (l) => <span className="font-mono text-[13px]">{l.path}</span> },
  { key: 'status', header: 'Status', render: (l) => <Badge status={l.status < 300 ? 'succeeded' : l.status < 500 ? 'pending' : 'failed'}>{String(l.status)}</Badge> },
  { key: 'ms', header: 'Time', render: (l) => `${l.duration_ms} ms`, align: 'right' },
  { key: 'at', header: 'When', render: (l) => <span className="text-ink-soft">{timeOnly(l.created_at)}</span> },
];

const deliveryColumns: Column<Delivery>[] = [
  { key: 'event', header: 'Event', render: (d) => <span className="font-mono text-[13px]">{d.event}</span> },
  { key: 'status', header: 'Status', render: (d) => <Badge status={d.status} /> },
  { key: 'http', header: 'Response', render: (d) => (d.http_status ? `HTTP ${d.http_status}` : d.last_error ?? '-') },
  { key: 'attempts', header: 'Attempts', render: (d) => d.attempts, align: 'right' },
  { key: 'at', header: 'Created', render: (d) => <span className="text-ink-soft">{timeOnly(d.created_at)}</span> },
];

function KeysTab() {
  const { mode } = useSession();
  const keys = useApi<Page<Key>>('/dashboard/keys');
  const [fresh, setFresh] = useState<{ public_key: string; secret_key: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shown = (keys.data?.data ?? []).filter((k) => k.mode === mode);

  async function roll() {
    if (!confirm('Roll your keys? The current secret key stops working immediately.')) return;
    setError(null);
    try {
      setFresh(await mutate(`/dashboard/keys/${mode}/roll`, {}, { public_key: 'pk_test_demo0000000000000000000000', secret_key: 'sk_test_demo000000000000000000000000000000000000000' }));
      keys.reload();
    } catch (e) {
      setError(errorText(e));
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {fresh ? (
        <Section title="Your new keys">
          <div className="flex flex-col gap-4">
            <Notice kind="warn">Copy the secret key now. We only show it once.</Notice>
            <CopyField label="Secret key" value={fresh.secret_key} secret />
            <CopyField label="Public key" value={fresh.public_key} />
          </div>
        </Section>
      ) : null}
      <Section title={`${mode === 'test' ? 'Test' : 'Live'} keys`} action={<button type="button" className="btn-secondary btn-sm" onClick={roll}>Roll keys</button>}>
        {error ? <Notice kind="bad">{error}</Notice> : null}
        <LoadState loading={keys.loading} error={keys.error} empty={shown.length === 0 && (mode === 'live' ? 'Live keys are issued after CBN authorisation and partner bank onboarding.' : 'No keys yet. Roll keys to create a pair.')}>
          <ul className="divide-y divide-line-soft text-sm">
            {shown.map((k) => (
              <li key={k.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span>
                  <span className="block font-medium">{k.kind === 'secret' ? 'Secret key (server only)' : 'Public key'}</span>
                  <code className="font-mono text-[13px] text-ink-soft">{k.display}</code>
                </span>
                <span className="text-ink-soft">{k.last_used_at ? `Last used ${timeOnly(k.last_used_at)}` : 'Never used'}</span>
              </li>
            ))}
          </ul>
        </LoadState>
        <p className="mt-3 text-sm text-ink-soft">For safety, full secret keys are only shown when created. Lost yours? Roll the keys.</p>
      </Section>
      <Section title="Quick test">
        <pre className="overflow-x-auto rounded-lg bg-side p-4 font-mono text-[13px] leading-relaxed text-[#E6EDF3]">
{`curl ${API_URL}/v1/payments \\
  -H "Authorization: Bearer $PAYLAB_SECRET_KEY" \\
  -H "Idempotency-Key: order_1001" \\
  -H "Content-Type: application/json" \\
  -d '{ "amount": 4500000, "email": "buyer@example.com", "reference": "order_1001" }'`}
        </pre>
        <p className="mt-3 text-sm text-ink-soft">
          Amounts are in kobo: 4500000 = ₦45,000. See the <Link href="/docs/quickstart/" className="font-medium text-brand hover:underline">quickstart</Link>.
        </p>
      </Section>
    </div>
  );
}

function WebhooksTab() {
  const { mode } = useSession();
  const endpoints = useApi<Page<Endpoint>>('/dashboard/webhooks');
  const deliveries = useApi<Page<Delivery>>(`/dashboard/webhooks/deliveries/${mode}`);
  const [url, setUrl] = useState('');
  const [secret, setSecret] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const mine = (endpoints.data?.data ?? []).filter((e) => e.mode === mode && e.active);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const r = await mutate<{ secret: string }>(`/dashboard/webhooks/${mode}`, { url }, { secret: 'whsec_demo0000000000000000000000000000000000000000' });
      setSecret(r.secret);
      setUrl('');
      endpoints.reload();
    } catch (err) {
      setError(errorText(err));
    }
  }

  async function remove(id: string) {
    try {
      await mutate(`/dashboard/webhooks/${id}`, undefined, {}, 'DELETE');
      endpoints.reload();
    } catch (err) {
      setError(errorText(err));
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Section title="Endpoints">
        <LoadState loading={endpoints.loading} error={endpoints.error} empty={false}>
          {mine.length ? (
            <ul className="mb-4 divide-y divide-line-soft text-sm">
              {mine.map((w) => (
                <li key={w.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <code className="break-all font-mono text-[13px]">{w.url}</code>
                  <span className="flex items-center gap-3">
                    <span className="text-ink-soft">{w.events.length ? w.events.join(', ') : 'All events'}</span>
                    <button type="button" className="text-bad-ink hover:underline" onClick={() => remove(w.id)}>Remove</button>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mb-4 text-sm text-ink-soft">No endpoints yet. Add the URL on your server that should receive events.</p>
          )}
        </LoadState>
        <form className="flex flex-wrap items-end gap-3" onSubmit={add}>
          <div className="min-w-[260px] flex-1">
            <Field label="Endpoint URL"><input className="input" type="url" required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://yourapp.com/webhooks/paylab" /></Field>
          </div>
          <button type="submit" className="btn-primary">Add endpoint</button>
        </form>
        {error ? <div className="mt-3"><Notice kind="bad">{error}</Notice></div> : null}
        {secret ? (
          <div className="mt-4 flex flex-col gap-3">
            <Notice kind="warn">Copy the signing secret now. We only show it once. Use it to check the X-PayLab-Signature header.</Notice>
            <CopyField label="Signing secret" value={secret} secret />
          </div>
        ) : null}
        <p className="mt-4 text-sm text-ink-soft">
          How to verify signatures: <Link href="/docs/webhooks/" className="font-medium text-brand hover:underline">Webhooks guide</Link>.
        </p>
      </Section>
      <Section title="Recent deliveries" flush>
        <LoadState loading={deliveries.loading} error={deliveries.error} empty={(deliveries.data?.data.length ?? 0) === 0 && 'No deliveries yet.'}>
          <DataTable columns={deliveryColumns} rows={deliveries.data?.data ?? []} />
        </LoadState>
      </Section>
    </div>
  );
}

function SimulatorTab() {
  const { base, mode } = useSession();
  const accounts = useApi<Page<VirtualAccount>>(`${base}/virtual-accounts?limit=50`);
  const [account, setAccount] = useState('');
  const [amount, setAmount] = useState('25000');
  const [result, setResult] = useState<{ kind: 'good' | 'warn' | 'bad'; text: string } | null>(null);
  const active = (accounts.data?.data ?? []).filter((v) => v.status === 'active');
  const first = active[0]?.account_number;

  useEffect(() => {
    if (!account && first) setAccount(first);
  }, [account, first]);

  if (mode !== 'test') return <Notice kind="info">The simulator only exists in test mode.</Notice>;

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setResult(null);
    const kobo = Math.round(Number(amount) * 100);
    try {
      const r = await mutate<{ payment: Payment | null }>(`${base}/test/credit/${account}`, { amount: kobo }, { payment: { status: 'succeeded' } as Payment });
      setResult(
        r.payment?.status === 'succeeded'
          ? { kind: 'good', text: `${naira(kobo)} received and confirmed. Your balance and webhooks have been updated.` }
          : { kind: 'warn', text: `${naira(kobo)} received but held for review (${r.payment?.failure_reason?.replace(/_/g, ' ') ?? 'amount mismatch'}).` },
      );
      accounts.reload();
    } catch (err) {
      setResult({ kind: 'bad', text: errorText(err) });
    }
  }

  return (
    <Section title="Simulate an incoming bank transfer">
      <LoadState loading={accounts.loading} error={accounts.error} empty={active.length === 0 && 'Create a virtual account first, or create a payment: every checkout payment gets its own account.'}>
        <form className="grid gap-4 md:grid-cols-3" onSubmit={send}>
          <Field label="Pay into">
            <select className="input" value={account} onChange={(e) => setAccount(e.target.value)}>
              {active.map((v) => <option key={v.id} value={v.account_number}>{v.account_number} ({v.type})</option>)}
            </select>
          </Field>
          <Field label="Amount (₦)"><input className="input" type="number" min={1} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
          <div className="flex items-end"><button type="submit" className="btn-primary w-full">Send test transfer</button></div>
        </form>
        {result ? <div className="mt-4"><Notice kind={result.kind}>{result.text}</Notice></div> : null}
        <p className="mt-4 text-sm text-ink-soft">For a checkout payment, send exactly the payment amount. Any other amount is held for review, just as it will be in live mode.</p>
      </LoadState>
    </Section>
  );
}

function LogsTab() {
  const { mode } = useSession();
  const logs = useApi<Page<Log>>(`/dashboard/logs/${mode}`);
  return (
    <Section title="Last 100 API requests" flush>
      <LoadState loading={logs.loading} error={logs.error} empty={(logs.data?.data.length ?? 0) === 0 && 'No API requests yet.'}>
        <DataTable columns={logColumns} rows={logs.data?.data ?? []} />
      </LoadState>
    </Section>
  );
}

export default function DevelopersPage() {
  const [tab, setTab] = useState('keys');
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('tab');
    if (t) setTab(t);
  }, []);

  return (
    <>
      <PageHeader title="Developers" description="API keys, webhooks, the bank simulator and request logs." />
      <DemoBanner />
      <Tabs
        tabs={[
          { id: 'keys', label: 'API keys' },
          { id: 'webhooks', label: 'Webhooks' },
          { id: 'simulator', label: 'Simulator' },
          { id: 'logs', label: 'API logs' },
        ]}
        active={tab}
        onChange={setTab}
      />
      {tab === 'keys' ? <KeysTab /> : tab === 'webhooks' ? <WebhooksTab /> : tab === 'simulator' ? <SimulatorTab /> : <LogsTab />}
    </>
  );
}
