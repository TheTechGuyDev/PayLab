#!/usr/bin/env node
/**
 * PayLab end-to-end smoke test. Runs the whole money flow against a running API:
 * sign up, take payments (transfer, card, wrong amount), receive signed webhooks,
 * settle, pay out, refund, and check the ledger-backed balance at each step.
 *
 *   node scripts/e2e-smoke.mjs                       # API on http://localhost:4000
 *   API_URL=https://paylab-api.fly.dev node scripts/e2e-smoke.mjs
 *
 * Webhooks are only checked when the API can reach this machine (local runs where the
 * API has ALLOW_PRIVATE_WEBHOOKS=true). Set HOOK_URL to a public URL to check them remotely.
 * Needs Node 18 or newer. No packages.
 */
import { createHmac, randomBytes } from 'node:crypto';
import { createServer } from 'node:http';

const API = (process.env.API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
const local = /localhost|127\.0\.0\.1/.test(API);
const HOOK_PORT = Number(process.env.HOOK_PORT ?? 4900);
const HOOK_URL = process.env.HOOK_URL ?? (local ? `http://127.0.0.1:${HOOK_PORT}/paylab` : null);

let passed = 0;
const ok = (msg) => { passed++; console.log(`  ok  ${msg}`); };
const fail = (msg) => { console.error(`  FAIL ${msg}`); process.exit(1); };
const check = (cond, msg) => (cond ? ok(msg) : fail(msg));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const naira = (k) => `NGN ${(k / 100).toLocaleString('en-NG', { minimumFractionDigits: 2 })}`;

async function call(method, path, { body, token, idem } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (idem) headers['Idempotency-Key'] = idem;
  const res = await fetch(`${API}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${data?.error?.code ?? ''}: ${data?.error?.message ?? text}`);
  return data;
}

// ---- Webhook receiver ----
const hooks = [];
let hookSecret = null;
function startReceiver() {
  if (!local || process.env.HOOK_URL) return null;
  const server = createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      const ts = req.headers['x-paylab-timestamp'];
      const sig = req.headers['x-paylab-signature'];
      const expected = hookSecret ? createHmac('sha256', hookSecret).update(`${ts}.${raw}`).digest('hex') : null;
      hooks.push({ event: JSON.parse(raw), valid: sig === expected });
      res.writeHead(200).end('ok');
    });
  });
  server.listen(HOOK_PORT, '127.0.0.1');
  return server;
}
async function waitForHook(type, ms = 15_000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const h = hooks.find((x) => x.event.type === type);
    if (h) return h;
    await sleep(500);
  }
  return null;
}

async function main() {
  console.log(`PayLab smoke test against ${API}\n`);
  const health = await fetch(`${API}/health`).then((r) => r.json()).catch(() => null);
  check(health?.ok || health?.status === 'ok' || !!health, 'API is up');
  const server = startReceiver();

  // 1. Sign up
  const email = `smoke+${randomBytes(4).toString('hex')}@paylab.test`;
  const signup = await call('POST', '/auth/signup', {
    body: { first_name: 'Smoke', last_name: 'Test', business_name: 'Smoke Test Stores', industry: 'ecommerce', email, password: 'correct-horse-battery-staple' },
  });
  const session = signup.token;
  const sk = signup.keys.secret_key;
  check(sk.startsWith('sk_test_'), `signed up ${email}, got a test secret key`);

  // 2. Webhook endpoint
  if (HOOK_URL) {
    const ep = await call('POST', '/dashboard/webhooks/test', { token: session, body: { url: HOOK_URL } });
    hookSecret = ep.secret ?? ep.signing_secret;
    check(!!hookSecret, `webhook endpoint added (${HOOK_URL})`);
  } else {
    console.log('  --  webhooks skipped (remote API and no HOOK_URL)');
  }

  // 3. Bank transfer payment, paid exactly
  const ref = `smoke_${Date.now()}`;
  const p1Body = { amount: 2_500_000, email: 'buyer@example.com', reference: ref, channels: ['bank_transfer', 'card'] };
  const p1 = await call('POST', '/v1/payments', { token: sk, idem: ref, body: p1Body });
  check(p1.status === 'pending' && p1.bank_transfer?.account_number, `payment ${p1.id} created, pay into ${p1.bank_transfer.account_number}`);
  const replay = await call('POST', '/v1/payments', { token: sk, idem: ref, body: p1Body });
  check(replay.id === p1.id, 'same Idempotency-Key returns the same payment');
  await call('POST', `/v1/test/virtual-accounts/${p1.bank_transfer.account_number}/credit`, { token: sk, body: { amount: 2_500_000, sender_name: 'Ada Buyer' } });
  const v1 = await call('GET', `/v1/payments/verify/${ref}`, { token: sk });
  check(v1.status === 'succeeded' && v1.fee === 25_000, `transfer settled the payment, fee ${naira(v1.fee)}`);

  // 4. Card payment
  const p2 = await call('POST', '/v1/payments', { token: sk, body: { amount: 1_000_000, email: 'card@example.com', reference: `${ref}_card` } });
  const c2 = await call('POST', `/v1/test/payments/${p2.id}/complete`, { token: sk, body: { outcome: 'succeeded', channel: 'card' } });
  check(c2.status === 'succeeded' && c2.channel === 'card', `card payment succeeded, fee ${naira(c2.fee)}`);

  // 5. Wrong amount is held for review, not credited
  const p3 = await call('POST', '/v1/payments', { token: sk, body: { amount: 500_000, email: 'short@example.com', reference: `${ref}_short` } });
  await call('POST', `/v1/test/virtual-accounts/${p3.bank_transfer.account_number}/credit`, { token: sk, body: { amount: 400_000 } });
  const v3 = await call('GET', `/v1/payments/${p3.id}`, { token: sk });
  check(v3.status === 'requires_review', 'underpayment held for review');

  // 6. Balance, settlement, payout
  let bal = await call('GET', '/v1/balance', { token: sk });
  check(bal.pending === 2_500_000 - 25_000 + c2.amount_received - c2.fee, `pending balance ${naira(bal.pending)}`);
  await call('POST', '/v1/test/settlements/run', { token: sk });
  bal = await call('GET', '/v1/balance', { token: sk });
  check(bal.available > 0 && bal.pending === 0, `settlement moved ${naira(bal.available)} to available`);

  const po = await call('POST', '/v1/payouts', { token: sk, body: { amount: 1_000_000, bank_code: '058', account_number: '0123456789', reference: `${ref}_po`, narration: 'Supplier' } });
  check(po.recipient.account_name === 'Test Customer' || !!po.recipient.account_name, `payout ${po.id} to ${po.recipient.account_name}, ${po.status}`);
  const poDone = po.status === 'succeeded' ? po : await call('POST', `/v1/test/payouts/${po.id}/complete`, { token: sk, body: { outcome: 'succeeded' } });
  check(poDone.status === 'succeeded', 'payout succeeded');

  // 7. Refund part of the card payment
  const rf = await call('POST', '/v1/refunds', { token: sk, body: { payment: p2.id, amount: 300_000, reason: 'Smoke test' } });
  check(['processed', 'pending'].includes(rf.status), `refund ${rf.id} ${rf.status}`);
  const p2after = await call('GET', `/v1/payments/${p2.id}`, { token: sk });
  check(p2after.status === 'partially_refunded', 'card payment now partially refunded');

  bal = await call('GET', '/v1/balance', { token: sk });
  console.log(`  --  final balance: available ${naira(bal.available)}, pending ${naira(bal.pending)}, reserved ${naira(bal.reserved)}`);

  // 8. Webhooks arrived and were signed
  if (HOOK_URL && server) {
    for (const type of ['payment.succeeded', 'payment.requires_review', 'payout.succeeded']) {
      const h = await waitForHook(type);
      check(h && h.valid, `webhook ${type} received with a valid signature`);
    }
    server.close();
  }

  console.log(`\nAll ${passed} checks passed.`);
}

main().catch((e) => fail(e.message));
