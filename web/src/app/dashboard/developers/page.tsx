'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Badge, CopyField, DataTable, Field, Notice, PageHeader, Section, Tabs, type Column } from '@/components/ui';
import { useMode } from '@/components/shell';
import { apiKeys, apiLogs, virtualAccounts, webhookDeliveries, webhookEndpoints } from '@/lib/mock-merchant';
import { naira, timeOnly } from '@/lib/format';

type Log = (typeof apiLogs)[number];
type Delivery = (typeof webhookDeliveries)[number];

const logColumns: Column<Log>[] = [
  { key: 'method', header: 'Method', render: (l) => <span className="font-mono text-xs font-semibold">{l.method}</span> },
  { key: 'path', header: 'Endpoint', render: (l) => <span className="font-mono text-[13px]">{l.path}</span> },
  { key: 'status', header: 'Status', render: (l) => <Badge status={l.status < 300 ? 'successful' : l.status < 500 ? 'pending' : 'failed'}>{String(l.status)}</Badge> },
  { key: 'ms', header: 'Time', render: (l) => `${l.ms} ms`, align: 'right' },
  { key: 'at', header: 'When', render: (l) => <span className="text-ink-soft">{timeOnly(l.at)}</span> },
];

const deliveryColumns: Column<Delivery>[] = [
  { key: 'event', header: 'Event', render: (d) => <span className="font-mono text-[13px]">{d.event}</span> },
  { key: 'ref', header: 'Reference', render: (d) => <span className="font-mono text-[13px]">{d.reference}</span> },
  { key: 'http', header: 'Response', render: (d) => <Badge status={d.httpStatus === 200 ? 'successful' : 'failed'}>{`HTTP ${d.httpStatus}`}</Badge> },
  { key: 'attempts', header: 'Attempts', render: (d) => d.attempts, align: 'right' },
  { key: 'at', header: 'Sent', render: (d) => <span className="text-ink-soft">{timeOnly(d.createdAt)}</span> },
];

const webhookSample = `// Node.js (Express): verify every PayLab webhook before trusting it
import crypto from 'node:crypto';

app.post('/api/paylab/webhook', express.raw({ type: 'application/json' }), (req, res) => {
  const timestamp = req.header('X-PayLab-Timestamp');
  const signature = req.header('X-PayLab-Signature');
  const expected = crypto
    .createHmac('sha256', process.env.PAYLAB_WEBHOOK_SECRET)
    .update(\`\${timestamp}.\${req.body}\`)
    .digest('hex');

  const fresh = Math.abs(Date.now() / 1000 - Number(timestamp)) < 300;
  if (!fresh || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) {
    return res.sendStatus(400);
  }
  const event = JSON.parse(req.body);
  // Always confirm with GET /v1/payments/verify/:reference before giving value.
  res.sendStatus(200);
});`;

export default function DevelopersPage() {
  const [tab, setTab] = useState('keys');
  const { live } = useMode();
  const [simResult, setSimResult] = useState<string | null>(null);
  const [simAccount, setSimAccount] = useState(virtualAccounts[0].accountNumber);
  const [simAmount, setSimAmount] = useState('25000');
  const [simOutcome, setSimOutcome] = useState('success');

  return (
    <>
      <PageHeader title="Developers" description="API keys, webhooks, the payment simulator and request logs." />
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

      {tab === 'keys' ? (
        <div className="flex flex-col gap-4">
          {live ? (
            <Notice kind="bad">Live keys are issued after business verification, CBN authorisation and partner bank onboarding. Use test keys for now.</Notice>
          ) : null}
          <Section title="Test keys">
            <div className="flex flex-col gap-4">
              <CopyField label="Public key (safe in your frontend or app)" value={apiKeys.test.public} />
              <CopyField label="Secret key (server only, never in an app or browser)" value={apiKeys.test.secret} secret />
              <div className="flex flex-wrap gap-3">
                <button type="button" className="btn-secondary">Roll secret key</button>
                <button type="button" className="btn-secondary">Restrict to IP addresses</button>
              </div>
            </div>
          </Section>
          <Section title="Quick test">
            <pre className="overflow-x-auto rounded-lg bg-side p-4 font-mono text-[13px] leading-relaxed text-[#E6EDF3]">
{`curl https://paylab-api.fly.dev/v1/payments \\
  -H "Authorization: Bearer ${apiKeys.test.secret.slice(0, 12)}..." \\
  -H "Idempotency-Key: order_1001" \\
  -H "Content-Type: application/json" \\
  -d '{ "amount": 4500000, "currency": "NGN", "email": "buyer@example.com", "reference": "order_1001" }'`}
            </pre>
            <p className="mt-3 text-sm text-ink-soft">Amounts are in kobo: 4500000 = ₦45,000. See the <Link href="/docs/quickstart/" className="font-medium text-brand hover:underline">quickstart</Link>.</p>
          </Section>
        </div>
      ) : null}

      {tab === 'webhooks' ? (
        <div className="flex flex-col gap-4">
          <Section title="Endpoint" action={<button type="button" className="btn-secondary btn-sm">Send test event</button>}>
            {webhookEndpoints.map((w) => (
              <div key={w.id} className="flex flex-col gap-3 text-sm">
                <div className="flex flex-wrap items-center gap-3">
                  <code className="rounded bg-canvas px-2 py-1 font-mono text-[13px]">{w.url}</code>
                  <Badge status={w.status} />
                  <span className="text-ink-soft">{w.successRate}% delivered first try</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {w.events.map((e) => (
                    <span key={e} className="rounded-full bg-canvas px-2.5 py-1 font-mono text-xs">{e}</span>
                  ))}
                </div>
              </div>
            ))}
            <div className="mt-4">
              <CopyField label="Signing secret" value="whsec_test_4c9e1b7a0f2d48e6b3a5" secret />
            </div>
          </Section>
          <Section title="Verify signatures">
            <pre className="overflow-x-auto rounded-lg bg-side p-4 font-mono text-[12.5px] leading-relaxed text-[#E6EDF3]">{webhookSample}</pre>
          </Section>
          <Section title="Recent deliveries" flush>
            <DataTable columns={deliveryColumns} rows={webhookDeliveries} />
          </Section>
        </div>
      ) : null}

      {tab === 'simulator' ? (
        <Section title="Simulate an incoming bank transfer">
          <form
            className="grid gap-4 md:grid-cols-3"
            onSubmit={(e) => {
              e.preventDefault();
              const kobo = Math.round(Number(simAmount) * 100);
              setSimResult(
                simOutcome === 'success'
                  ? `Credit of ${naira(kobo)} to ${simAccount} confirmed. Ledger updated, payment.succeeded webhook queued.`
                  : simOutcome === 'mismatch'
                    ? `Credit of ${naira(kobo)} received but did not match the expected amount. Payment moved to review.`
                    : `Transfer to ${simAccount} timed out at the bank. Payment stays pending and PayLab will re-query the bank.`,
              );
            }}
          >
            <Field label="Virtual account">
              <select className="input" value={simAccount} onChange={(e) => setSimAccount(e.target.value)}>
                {virtualAccounts.map((v) => (
                  <option key={v.id} value={v.accountNumber}>
                    {v.accountNumber} · {v.customer}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Amount (₦)">
              <input className="input" type="number" min={1} value={simAmount} onChange={(e) => setSimAmount(e.target.value)} />
            </Field>
            <Field label="Outcome">
              <select className="input" value={simOutcome} onChange={(e) => setSimOutcome(e.target.value)}>
                <option value="success">Successful credit</option>
                <option value="mismatch">Wrong amount</option>
                <option value="timeout">Bank timeout</option>
              </select>
            </Field>
            <div className="md:col-span-3">
              <button type="submit" className="btn-primary">Send test transfer</button>
            </div>
          </form>
          {simResult ? (
            <div className="mt-4">
              <Notice kind={simOutcome === 'success' ? 'good' : 'warn'}>{simResult}</Notice>
            </div>
          ) : null}
          <p className="mt-4 text-sm text-ink-soft">
            Magic amounts in the API: ending in .01 fails, .02 stays pending for 60 seconds, .03 times out. Test account 0000000001 resolves to &ldquo;Test Customer&rdquo;.
          </p>
        </Section>
      ) : null}

      {tab === 'logs' ? (
        <Section title="Last API requests" flush>
          <DataTable columns={logColumns} rows={apiLogs} />
        </Section>
      ) : null}
    </>
  );
}
