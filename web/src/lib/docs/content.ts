import type { Call, Lang } from './samples';

export type Block =
  | { t: 'p'; text: string }
  | { t: 'h2'; text: string }
  | { t: 'list'; items: string[]; ordered?: boolean }
  | { t: 'code'; call: Call }
  | { t: 'snippet'; title?: string; code: string; lang?: string }
  | { t: 'multi'; codes: Partial<Record<Lang, string>> }
  | { t: 'table'; head: string[]; rows: string[][] }
  | { t: 'note'; kind: 'info' | 'warn' | 'good'; text: string }
  | {
      t: 'endpoint';
      method: Call['method'];
      path: string;
      summary: string;
      params?: [name: string, type: string, required: boolean, description: string][];
      call: Call;
      response: string;
    };

export interface DocPage {
  slug: string;
  title: string;
  group: string;
  lead: string;
  blocks: Block[];
}

const payment = {
  id: 'pay_01JF8Z6Q3W8K2N',
  object: 'payment',
  reference: 'order_1001',
  amount: 4500000,
  currency: 'NGN',
  status: 'pending',
  channel: null,
  email: 'buyer@example.com',
  fee: 45000,
  checkout_url: 'https://thetechguydev.github.io/PayLab/checkout/?payment=pay_01JF8Z6Q3W8K2N',
  bank_transfer: { account_number: '9912345678', account_name: 'PayLab/Ade Stores', bank_name: 'PayLab Test Bank', expires_at: '2026-12-06T20:11:00Z' },
  metadata: { order_id: '1001' },
  mode: 'test',
  created_at: '2026-12-06T19:41:00Z',
  paid_at: null,
};

const j = (v: unknown) => JSON.stringify(v, null, 2);

export const docs: DocPage[] = [
  /* ------------------------------------------------------------------ */
  /* Getting started                                                     */
  /* ------------------------------------------------------------------ */
  {
    slug: 'introduction',
    group: 'Getting started',
    title: 'Introduction',
    lead: 'PayLab lets any platform collect payments, create bank accounts for its users, send payouts and settle the same day, through one REST API.',
    blocks: [
      { t: 'note', kind: 'warn', text: 'PayLab is in simulation. Every key is a test key and no real money moves until PayLab holds CBN authorisation and a partner bank is live.' },
      { t: 'h2', text: 'What you can build' },
      {
        t: 'table',
        head: ['Platform', 'What PayLab does for you', 'Start here'],
        rows: [
          ['Online shops and WooCommerce stores', 'Checkout, order verification, refunds', '[E-commerce guide](/docs/guide-ecommerce/)'],
          ['SaaS and subscription apps', 'Charge customers on a schedule, invoices', '[Subscriptions guide](/docs/guide-subscriptions/)'],
          ['Marketplaces', 'Collect once, split between sellers and you', '[Marketplaces guide](/docs/guide-marketplaces/)'],
          ['Fintech and wallet apps', 'A bank account number for every user, transfers out', '[Fintech guide](/docs/guide-fintech/)'],
          ['Ride-hailing and logistics', 'Rider payments, daily driver payouts', '[Mobility guide](/docs/guide-mobility/)'],
          ['Schools, events and NGOs', 'Fees, tickets, donations with clean reconciliation', '[Schools, events and NGOs](/docs/guide-schools-events/)'],
        ],
      },
      { t: 'h2', text: 'How it fits together' },
      {
        t: 'list',
        ordered: true,
        items: [
          'Your server creates a payment or a virtual account with your **secret key**.',
          'Your customer pays by bank transfer (or card later) on PayLab checkout or inside your own app.',
          'PayLab confirms the money with the bank, records it in a double-entry ledger and sends your server a signed **webhook**.',
          'Your server verifies the payment with one API call, then gives value (ships the order, credits the wallet).',
          'PayLab settles your balance to your bank account the same day, or you pay out to others through the API.',
        ],
      },
      { t: 'h2', text: 'Base URL' },
      { t: 'snippet', code: 'https://paylab-api.fly.dev/v1' },
      { t: 'p', text: 'All requests use HTTPS and JSON. All amounts are whole numbers in **kobo** (₦1 = 100 kobo).' },
    ],
  },
  {
    slug: 'quickstart',
    group: 'Getting started',
    title: 'Quickstart: your first payment in 5 minutes',
    lead: 'Create a payment, pay it in the test checkout, and verify it from your server.',
    blocks: [
      { t: 'h2', text: '1. Get your test keys' },
      { t: 'p', text: 'Sign up, open **Developers → API keys** in the dashboard and copy your test secret key (`sk_test_...`). Keep it on your server only.' },
      { t: 'h2', text: '2. Create a payment' },
      { t: 'code', call: { method: 'POST', path: '/payments', body: { amount: 4500000, currency: 'NGN', email: 'buyer@example.com', reference: 'order_1001', callback_url: 'https://yourapp.com/paid' } } },
      { t: 'snippet', title: 'Response 201', lang: 'json', code: j(payment) },
      { t: 'h2', text: '3. Send the customer to checkout' },
      { t: 'p', text: 'Redirect the customer to `checkout_url`. In test mode, click **I\'ve sent the money** to simulate a bank transfer. After payment, PayLab sends the customer to your `callback_url` with `?reference=order_1001`.' },
      { t: 'h2', text: '4. Verify before you give value' },
      { t: 'code', call: { method: 'GET', path: '/payments/verify/order_1001' } },
      { t: 'p', text: 'Only ship, credit or unlock when `status` is `succeeded` and `amount` matches what you expected. Never trust the redirect alone: anyone can type a URL.' },
      { t: 'h2', text: '5. Listen for webhooks' },
      { t: 'p', text: 'Add your webhook URL in **Developers → Webhooks**. You will receive `payment.succeeded` within about a second of the bank confirming. See [Webhooks](/docs/webhooks/).' },
    ],
  },
  {
    slug: 'authentication',
    group: 'Getting started',
    title: 'Authentication and keys',
    lead: 'Every request is authenticated with an API key in the Authorization header.',
    blocks: [
      { t: 'snippet', code: 'Authorization: Bearer sk_test_51b8e0f7a2c94d3e8b6f1a7c0d2e9f45' },
      {
        t: 'table',
        head: ['Key', 'Starts with', 'Where it goes', 'Can do'],
        rows: [
          ['Secret key', '`sk_test_` / `sk_live_`', 'Your server only', 'Everything: payments, payouts, refunds'],
          ['Public key', '`pk_test_` / `pk_live_`', 'Your website, mobile app, SDK', 'Open checkout only. Cannot read or move money'],
        ],
      },
      { t: 'p', text: 'The key decides the mode: a test key only ever sees test data, a live key only live data. They can never mix.' },
      { t: 'note', kind: 'warn', text: 'Never put a secret key in a mobile app, browser code, a public repo or a screenshot. If one leaks, roll it at once in Developers → API keys. The old key stops working immediately.' },
      { t: 'h2', text: 'Restricting keys' },
      { t: 'p', text: 'You can limit a secret key to a list of server IP addresses. Requests from any other IP get `403 ip_not_allowed`.' },
    ],
  },
  {
    slug: 'test-mode',
    group: 'Getting started',
    title: 'Test mode and the simulator',
    lead: 'Test mode behaves like live mode, with a simulated bank behind it. Use it to try every success and failure path.',
    blocks: [
      { t: 'h2', text: 'Magic values' },
      {
        t: 'table',
        head: ['Use this', 'To get'],
        rows: [
          ['Amount ending in `01` kobo (e.g. 450001)', 'Payment fails'],
          ['Amount ending in `02` kobo', 'Payment stays pending for 60 seconds, then succeeds'],
          ['Amount ending in `03` kobo', 'Bank times out; PayLab re-queries and resolves it'],
          ['Account number `0000000001`, any bank', 'Name enquiry returns "Test Customer"'],
          ['Account number `0000000009`', 'Payout fails with `account_not_found`'],
          ['Account number `0000000008`', 'Payout succeeds, then is reversed by the bank'],
          ['BVN `22222222222`', 'Passes BVN checks'],
          ['Card `5060 9900 0000 0001`', 'Card payment succeeds (OTP 123456)'],
          ['Card `5060 9900 0000 0002`', 'Card is declined'],
        ],
      },
      { t: 'h2', text: 'Simulate a bank transfer into a virtual account' },
      { t: 'code', call: { method: 'POST', path: '/test/virtual-accounts/9912345678/credit', body: { amount: 2500000, sender_name: 'Chioma Okeke', sender_bank: 'GTBank' } } },
      { t: 'p', text: 'This runs the real pipeline: matching, ledger posting and webhooks. The endpoint does not exist in live mode.' },
    ],
  },

  /* ------------------------------------------------------------------ */
  /* Core concepts                                                       */
  /* ------------------------------------------------------------------ */
  {
    slug: 'payment-lifecycle',
    group: 'Core concepts',
    title: 'Payment lifecycle',
    lead: 'A payment only becomes succeeded after the bank confirms it. PayLab never reports success early.',
    blocks: [
      {
        t: 'table',
        head: ['Status', 'Meaning', 'What you do'],
        rows: [
          ['`pending`', 'Created, customer has not paid yet', 'Wait'],
          ['`processing`', 'Bank has the request, final answer not in yet', 'Wait. Do not give value'],
          ['`succeeded`', 'Bank confirmed the money', 'Verify, then give value'],
          ['`failed`', 'Bank declined or the customer gave up', 'Ask the customer to try again'],
          ['`expired`', 'Not paid before `expires_at`', 'Create a new payment'],
          ['`requires_review`', 'Wrong amount or a risk flag', 'PayLab or you decide: accept or refund'],
          ['`refunded` / `partially_refunded`', 'Money sent back', 'Update your order'],
        ],
      },
      { t: 'h2', text: 'Wrong amounts on bank transfers' },
      { t: 'p', text: 'If a customer sends less or more than expected to a dynamic account, the payment moves to `requires_review`. Your default rule (in Settings) decides: accept as is, accept and refund the difference, or refund everything.' },
    ],
  },
  {
    slug: 'idempotency',
    group: 'Core concepts',
    title: 'Idempotency: safe retries',
    lead: 'Send an Idempotency-Key with every POST so a retried request can never charge or pay out twice.',
    blocks: [
      { t: 'snippet', code: 'Idempotency-Key: payout_vendor_88_2026-12-06' },
      {
        t: 'list',
        items: [
          'Use a value that is unique to the action, like your order ID or payout ID. Up to 255 characters.',
          'If you send the same key again within 24 hours, PayLab returns the first response and does nothing new.',
          'If you send the same key with a different body, you get `409 idempotency_key_reused`.',
          'If the first request is still running, you get `409 request_in_progress`. Wait and retry.',
        ],
      },
      { t: 'note', kind: 'info', text: 'Network timeouts happen. Retrying a payout without an idempotency key is how money gets sent twice.' },
    ],
  },
  {
    slug: 'errors',
    group: 'Core concepts',
    title: 'Errors',
    lead: 'Errors use HTTP status codes and one JSON shape, with a request_id you can share with support.',
    blocks: [
      { t: 'snippet', lang: 'json', code: j({ error: { type: 'invalid_request', code: 'amount_too_small', message: 'Amount must be at least 10000 kobo (₦100).', param: 'amount', request_id: 'req_7Hc2kLm9' } }) },
      {
        t: 'table',
        head: ['HTTP', 'type', 'Common codes'],
        rows: [
          ['400', '`invalid_request`', '`missing_param`, `amount_too_small`, `invalid_bank_code`'],
          ['401', '`authentication_error`', '`invalid_api_key`, `key_revoked`'],
          ['403', '`permission_error`', '`ip_not_allowed`, `live_mode_not_enabled`, `kyc_required`'],
          ['404', '`not_found`', '`payment_not_found`, `account_not_found`'],
          ['409', '`conflict`', '`idempotency_key_reused`, `request_in_progress`, `duplicate_reference`'],
          ['422', '`unprocessable`', '`insufficient_balance`, `limit_exceeded`, `name_mismatch`'],
          ['429', '`rate_limit`', '`too_many_requests` (see Retry-After header)'],
          ['500 / 503', '`api_error`', 'Safe to retry with the same Idempotency-Key'],
        ],
      },
    ],
  },
  {
    slug: 'pagination',
    group: 'Core concepts',
    title: 'Lists and pagination',
    lead: 'List endpoints return pages of up to 100 items, newest first, with a cursor for the next page.',
    blocks: [
      { t: 'code', call: { method: 'GET', path: '/payments?limit=50&status=succeeded&from=2026-12-01' } },
      { t: 'snippet', lang: 'json', code: j({ data: ['...'], has_more: true, next_cursor: 'pay_01JF8YZ2...' }) },
      { t: 'p', text: 'Pass `cursor=<next_cursor>` to get the next page. Stop when `has_more` is false.' },
    ],
  },
  {
    slug: 'webhooks',
    group: 'Core concepts',
    title: 'Webhooks',
    lead: 'PayLab POSTs a signed JSON event to your URL whenever something changes. Verify the signature, reply 200 fast, then do your work.',
    blocks: [
      { t: 'h2', text: 'Event shape' },
      { t: 'snippet', lang: 'json', code: j({ id: 'evt_01JF9A2...', type: 'payment.succeeded', created_at: '2026-12-06T19:42:10Z', mode: 'test', data: { ...payment, status: 'succeeded', channel: 'bank_transfer', paid_at: '2026-12-06T19:42:08Z' } }) },
      { t: 'h2', text: 'Verify the signature' },
      { t: 'p', text: 'Each request has `X-PayLab-Timestamp` and `X-PayLab-Signature` headers. The signature is HMAC-SHA256 of `timestamp + "." + raw body`, using your webhook signing secret, in hex. Reject anything older than 5 minutes.' },
      {
        t: 'multi',
        codes: {
          'Node.js': `import crypto from 'node:crypto';

export function verifyPayLab(rawBody, timestamp, signature, secret) {
  const expected = crypto.createHmac('sha256', secret).update(\`\${timestamp}.\${rawBody}\`).digest('hex');
  const fresh = Math.abs(Date.now() / 1000 - Number(timestamp)) < 300;
  return fresh && signature?.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}`,
          PHP: `<?php
function verify_paylab(string $rawBody, string $timestamp, string $signature, string $secret): bool {
  $expected = hash_hmac('sha256', $timestamp . '.' . $rawBody, $secret);
  $fresh = abs(time() - (int) $timestamp) < 300;
  return $fresh && hash_equals($expected, $signature);
}
// $rawBody = file_get_contents('php://input');`,
          Python: `import hmac, hashlib, time

def verify_paylab(raw_body: bytes, timestamp: str, signature: str, secret: str) -> bool:
    expected = hmac.new(secret.encode(), f"{timestamp}.".encode() + raw_body, hashlib.sha256).hexdigest()
    fresh = abs(time.time() - int(timestamp)) < 300
    return fresh and hmac.compare_digest(expected, signature)`,
          Dart: `import 'dart:convert';
import 'package:crypto/crypto.dart';

// Run this on your server (Dart Frog, Shelf, Cloud Functions), not in the app.
bool verifyPayLab(String rawBody, String timestamp, String signature, String secret) {
  final expected = Hmac(sha256, utf8.encode(secret)).convert(utf8.encode('$timestamp.$rawBody')).toString();
  final age = DateTime.now().millisecondsSinceEpoch ~/ 1000 - int.parse(timestamp);
  return age.abs() < 300 && expected == signature;
}`,
        },
      },
      { t: 'h2', text: 'Delivery rules' },
      {
        t: 'list',
        items: [
          'Reply with any 2xx within 10 seconds. Do slow work after replying.',
          'Failed deliveries retry with backoff: 1 min, 5 min, 30 min, 2 h, 6 h, then every 12 h for 3 days.',
          'The same event can arrive twice. Use the event `id` to ignore duplicates.',
          'Events can arrive out of order. Always check the latest status with a GET before acting on money.',
        ],
      },
      { t: 'h2', text: 'All events' },
      {
        t: 'table',
        head: ['Event', 'When'],
        rows: [
          ['`payment.succeeded`', 'Bank confirmed a payment'],
          ['`payment.failed`', 'Payment declined or abandoned'],
          ['`payment.requires_review`', 'Wrong amount or risk flag'],
          ['`virtual_account.credited`', 'Money arrived in a static virtual account'],
          ['`payout.succeeded`', 'Recipient bank confirmed the transfer'],
          ['`payout.failed`', 'Transfer failed; money is back in your balance'],
          ['`payout.reversed`', 'Bank returned a transfer that had succeeded'],
          ['`refund.processed`', 'Refund reached the customer'],
          ['`settlement.paid`', 'Your balance was settled to your bank account'],
        ],
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  /* Guides                                                              */
  /* ------------------------------------------------------------------ */
  {
    slug: 'guide-ecommerce',
    group: 'Guides by platform',
    title: 'E-commerce and online stores',
    lead: 'Take payment for an order, confirm it, then ship.',
    blocks: [
      {
        t: 'list',
        ordered: true,
        items: [
          'When the customer clicks Pay, your server calls `POST /payments` with the order total and your order ID as `reference`.',
          'Redirect the customer to `checkout_url`. PayLab sends them back to your `callback_url` with `?reference=` when they finish.',
          'On `payment.succeeded`, call `GET /payments/verify/{reference}`, check the amount, mark the order paid.',
          'For returns, call `POST /refunds`.',
        ],
      },
      { t: 'code', call: { method: 'POST', path: '/payments', body: { amount: 1875000, email: 'buyer@example.com', reference: 'wc_order_5521', callback_url: 'https://shop.example/checkout/order-received/5521', metadata: { order_id: 5521, items: 3 } } } },
      { t: 'note', kind: 'info', text: 'Using WooCommerce? The PayLab plugin does all of this for you. See the WooCommerce page under Plugins and SDKs.' },
    ],
  },
  {
    slug: 'guide-subscriptions',
    group: 'Guides by platform',
    title: 'SaaS and subscriptions',
    lead: 'Charge customers every month for your software, gym, school portal or content.',
    blocks: [
      { t: 'p', text: 'Today you can run subscriptions with a **static virtual account per customer**: the customer sets up a standing order or pays each cycle into their own number, and PayLab matches every credit to them automatically.' },
      {
        t: 'list',
        ordered: true,
        items: [
          'When a customer subscribes, create a static virtual account for them.',
          'Show the account number in their billing page. Send it with every invoice.',
          'On `virtual_account.credited`, extend their plan by the amount paid.',
          'If no payment arrives by the due date, email a reminder and pause access after your grace period.',
        ],
      },
      { t: 'code', call: { method: 'POST', path: '/virtual-accounts', body: { type: 'static', customer: { email: 'ceo@client.example', name: 'Client Ltd' }, metadata: { plan: 'pro_monthly' } } } },
      { t: 'note', kind: 'info', text: 'Card and direct-debit auto-charging (`/plans`, `/subscriptions`) will be added when PayLab connects a card processor. The API shape will match the rest of PayLab.' },
    ],
  },
  {
    slug: 'guide-marketplaces',
    group: 'Guides by platform',
    title: 'Marketplaces',
    lead: 'Collect once from the buyer and split the money between sellers and your platform fee.',
    blocks: [
      { t: 'h2', text: '1. Create a subaccount for each seller' },
      { t: 'code', call: { method: 'POST', path: '/subaccounts', body: { business_name: 'Mama Put Kitchen', bank_code: '058', account_number: '0123456789', settlement_schedule: 'same_day' } } },
      { t: 'h2', text: '2. Add a split to the payment' },
      { t: 'code', call: { method: 'POST', path: '/payments', body: { amount: 1200000, email: 'buyer@example.com', reference: 'mkt_9912', split: [{ subaccount: 'sub_01JF...', amount: 1050000 }], fee_bearer: 'platform' } } },
      { t: 'p', text: 'Whatever is not given to subaccounts stays with you, minus PayLab fees. `fee_bearer` decides who pays the PayLab fee: `platform` (you) or `subaccount`.' },
      { t: 'note', kind: 'good', text: 'Sellers are settled directly to their own bank accounts. You never have to hold their money.' },
    ],
  },
  {
    slug: 'guide-fintech',
    group: 'Guides by platform',
    title: 'Fintech and wallet apps',
    lead: 'Give every user a bank account number they can fund from any bank, and let them send money out.',
    blocks: [
      { t: 'note', kind: 'warn', text: 'Holding user balances (a wallet) is a regulated activity. In Nigeria your app needs its own licence or must partner with a licensed institution. PayLab moves the money; it does not make your wallet legal.' },
      { t: 'h2', text: '1. Create a static account for each user' },
      { t: 'code', call: { method: 'POST', path: '/virtual-accounts', body: { type: 'static', customer: { email: 'ada@example.com', name: 'Ada Obi', bvn: '22222222222' }, reference: 'user_4412' } } },
      { t: 'h2', text: '2. Credit the user on every transfer' },
      { t: 'p', text: 'On `virtual_account.credited`, read `data.amount` and `data.virtual_account.reference`, then credit that user in your own ledger once per event `id`.' },
      { t: 'h2', text: '3. Send money out' },
      { t: 'code', call: { method: 'POST', path: '/payouts', body: { amount: 500000, bank_code: '058', account_number: '0123456789', narration: 'Transfer from Ada', reference: 'wd_88213' } } },
      { t: 'p', text: 'Always resolve the account name first with `POST /accounts/resolve` and show it to the user before they confirm.' },
    ],
  },
  {
    slug: 'guide-mobility',
    group: 'Guides by platform',
    title: 'Ride-hailing, delivery and logistics',
    lead: 'Collect from riders or customers, keep your commission, and pay drivers every day.',
    blocks: [
      {
        t: 'list',
        ordered: true,
        items: [
          'Collect each trip with `POST /payments` (or a static account per rider for top-ups).',
          'Record each driver\'s share in your system as trips complete.',
          'Every evening, send all driver earnings with one `POST /payouts/bulk` call.',
          'Listen for `payout.failed` and `payout.reversed` to catch wrong bank details.',
        ],
      },
      { t: 'code', call: { method: 'POST', path: '/payouts/bulk', body: { reference: 'drivers_2026-12-06', payouts: [{ amount: 1850000, bank_code: '058', account_number: '0123456789', narration: 'GoRide earnings 6 Dec', reference: 'drv_17_1206' }, { amount: 2310000, bank_code: '044', account_number: '0987654321', narration: 'GoRide earnings 6 Dec', reference: 'drv_23_1206' }] } } },
    ],
  },
  {
    slug: 'guide-schools-events',
    group: 'Guides by platform',
    title: 'Schools, events and NGOs',
    lead: 'Collect fees, tickets or donations and know exactly who paid for what.',
    blocks: [
      {
        t: 'table',
        head: ['Use case', 'Best tool'],
        rows: [
          ['School fees per student', 'Static virtual account per student, `reference` = student ID'],
          ['One-off fee or levy', 'Payment link shared on WhatsApp'],
          ['Event tickets', '`POST /payments` per ticket order; issue the ticket on `payment.succeeded`'],
          ['Donations of any amount', 'Payment link with "customer sets amount"'],
        ],
      },
      { t: 'code', call: { method: 'POST', path: '/virtual-accounts', body: { type: 'static', customer: { email: 'parent@example.com', name: 'Tolu Ajayi (JSS2B)' }, reference: 'student_JSS2B_0142' } } },
    ],
  },

  /* ------------------------------------------------------------------ */
  /* API reference                                                       */
  /* ------------------------------------------------------------------ */
  /* Plugins and SDKs                                                    */
  /* ------------------------------------------------------------------ */
  {
    slug: 'woocommerce',
    group: 'Plugins and SDKs',
    title: 'WooCommerce plugin',
    lead: 'Take PayLab payments in a WordPress store without writing code. Works with the classic and block checkout.',
    blocks: [
      { t: 'h2', text: 'Install' },
      {
        t: 'list',
        ordered: true,
        items: [
          'Download `paylab-for-woocommerce.zip` from the PayLab GitHub repository (folder `plugins/woocommerce`, or run `build.sh` there).',
          'In WordPress, open Plugins, Add New, Upload Plugin. Choose the zip, install, then activate.',
          'In WooCommerce, Settings, General, set the currency to Nigerian naira. PayLab only shows for Naira stores.',
          'Open WooCommerce, Settings, Payments, PayLab. Paste your secret key from the PayLab dashboard (Developers, API keys).',
          'Copy the webhook URL shown under "Webhook signing secret". In the PayLab dashboard, Developers, Webhooks, add it, then paste the signing secret it shows you back into WordPress.',
          'Tick Enable and save.',
        ],
      },
      { t: 'h2', text: 'What happens at checkout' },
      {
        t: 'table',
        head: ['Step', 'What the plugin does'],
        rows: [
          ['Customer places the order', 'Creates a PayLab payment for the order total, with reference `wc_{order id}_{random}`, and sends the customer to the PayLab checkout.'],
          ['Customer pays', 'PayLab sends them back to your store. The plugin verifies the payment with the API before marking the order paid.'],
          ['Customer closes the tab', 'The signed `payment.succeeded` webhook completes the order anyway.'],
          ['Customer sends the wrong amount', 'The order goes On hold with a note. PayLab holds the money for review.'],
          ['You refund in WooCommerce', 'The plugin calls `POST /refunds`. Full and partial refunds both work.'],
        ],
      },
      { t: 'note', kind: 'info', text: 'The plugin never trusts the browser or the webhook body on its own. Every status change is confirmed with `GET /payments/verify/{reference}` first.' },
      { t: 'h2', text: 'Test it' },
      {
        t: 'list',
        items: [
          'Place an order. On the PayLab checkout, choose Simulate payment, or pay with test card `5060 9900 0000 0001`.',
          'Use card `5060 9900 0000 0002` to see a decline: the order stays Pending payment and the customer can try again.',
          'Turn on the Debug log setting to see every PayLab request in WooCommerce, Status, Logs (source "paylab").',
        ],
      },
    ],
  },
  {
    slug: 'flutter',
    group: 'Plugins and SDKs',
    title: 'Flutter and Dart',
    lead: 'Two packages: `paylab` for your Dart server, and `paylab_flutter` to show the checkout in your app.',
    blocks: [
      { t: 'note', kind: 'warn', text: 'Never put a secret key in a Flutter app. Anyone can pull it out of the APK or web build. The app talks to your backend; your backend talks to PayLab.' },
      { t: 'h2', text: 'The flow' },
      {
        t: 'list',
        ordered: true,
        items: [
          'The app asks your backend to start a payment. The backend calls `POST /payments` with a `callback_url` and returns `checkout_url`.',
          'The app calls `PayLabCheckout.open(...)`. It closes by itself when PayLab sends the customer to your `callback_url`.',
          'The app asks your backend to verify the reference. Only give value when the backend says `succeeded`.',
          'Your backend also listens for webhooks, so the wallet or order updates even if the app was closed.',
        ],
      },
      { t: 'h2', text: 'In the app' },
      {
        t: 'snippet',
        title: 'pubspec.yaml',
        lang: 'yaml',
        code: `dependencies:
  paylab_flutter:
    git:
      url: https://github.com/TheTechGuyDev/PayLab
      path: sdks/flutter/paylab_flutter`,
      },
      {
        t: 'snippet',
        title: 'Open the checkout',
        lang: 'dart',
        code: `final result = await PayLabCheckout.open(
  context,
  checkoutUrl: checkoutUrl, // from your backend
  callbackUrl: 'https://yourapp.com/paylab/done',
);
if (result != null && result.completed) {
  // Ask your backend to verify result.reference
}`,
      },
      { t: 'h2', text: 'On a Dart server' },
      {
        t: 'snippet',
        title: 'Create and verify',
        lang: 'dart',
        code: `final paylab = PayLab('sk_test_...');
final payment = await paylab.payments.create(
  amount: 500000, // NGN 5,000 in kobo
  email: 'ada@example.com',
  reference: 'topup_1042',
  callbackUrl: 'https://yourapp.com/paylab/done',
);
// later
final checked = await paylab.payments.verify('topup_1042');
if (checked.isPaid) { /* credit the wallet */ }`,
      },
      {
        t: 'snippet',
        title: 'Verify a webhook',
        lang: 'dart',
        code: `final event = PayLabWebhooks('whsec_...').verify(
  rawBody: rawBody,
  timestamp: headers['x-paylab-timestamp'],
  signature: headers['x-paylab-signature'],
);`,
      },
      { t: 'h2', text: 'Supabase backend' },
      { t: 'p', text: 'If your app runs on Supabase, the repository has ready Edge Functions in `examples/nova-supabase`: create a payment, verify it, and a webhook that credits the wallet exactly once.' },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: 'api-payments',
    group: 'API reference',
    title: 'Payments',
    lead: 'A payment is one attempt to collect money from a customer.',
    blocks: [
      {
        t: 'endpoint',
        method: 'POST',
        path: '/payments',
        summary: 'Create a payment and get a checkout URL.',
        params: [
          ['amount', 'integer', true, 'In kobo. Minimum 10000 (₦100).'],
          ['email', 'string', true, 'Customer email for the receipt.'],
          ['currency', 'string', false, 'Only `NGN` for now.'],
          ['reference', 'string', false, 'Your unique ID for this payment. Generated if missing.'],
          ['channels', 'string[]', false, '`bank_transfer`, `card`. Default: all enabled.'],
          ['callback_url', 'string', false, 'Where checkout sends the customer after paying.'],
          ['expires_in', 'integer', false, 'Seconds until the payment expires. Default 1800.'],
          ['split', 'object[]', false, 'Marketplace split: `[{ subaccount, amount }]`.'],
          ['metadata', 'object', false, 'Up to 20 keys of your own data. Returned in webhooks.'],
        ],
        call: { method: 'POST', path: '/payments', body: { amount: 4500000, email: 'buyer@example.com', reference: 'order_1001' } },
        response: j(payment),
      },
      {
        t: 'endpoint',
        method: 'GET',
        path: '/payments/verify/{reference}',
        summary: 'Get the confirmed status of a payment by your reference. Call this before giving value.',
        call: { method: 'GET', path: '/payments/verify/order_1001' },
        response: j({ ...payment, status: 'succeeded', channel: 'bank_transfer', paid_at: '2026-12-06T19:42:08Z' }),
      },
      { t: 'endpoint', method: 'GET', path: '/payments/{id}', summary: 'Get one payment by PayLab ID.', call: { method: 'GET', path: '/payments/pay_01JF8Z6Q3W8K2N' }, response: j(payment) },
      {
        t: 'endpoint',
        method: 'GET',
        path: '/payments',
        summary: 'List payments, newest first.',
        params: [
          ['status', 'string', false, 'Filter by status.'],
          ['from / to', 'date', false, 'ISO dates.'],
          ['limit', 'integer', false, '1 to 100. Default 20.'],
          ['cursor', 'string', false, 'From `next_cursor`.'],
        ],
        call: { method: 'GET', path: '/payments?limit=20' },
        response: j({ data: [payment], has_more: false, next_cursor: null }),
      },
    ],
  },
  {
    slug: 'api-virtual-accounts',
    group: 'API reference',
    title: 'Virtual accounts',
    lead: 'Account numbers from PayLab\'s partner bank that route transfers to you. Static accounts last forever; dynamic ones are for one payment.',
    blocks: [
      { t: 'note', kind: 'info', text: 'A virtual account is a collection number, not a separate bank account in your customer\'s name. Funds land in PayLab\'s pooled account at the partner bank and are tracked to you in the ledger.' },
      {
        t: 'endpoint',
        method: 'POST',
        path: '/virtual-accounts',
        summary: 'Create a static or dynamic virtual account.',
        params: [
          ['type', 'string', true, '`static` or `dynamic`.'],
          ['customer.email', 'string', true, 'Customer email.'],
          ['customer.name', 'string', true, 'Shown as PayLab/<your name> - <customer name>.'],
          ['customer.bvn', 'string', false, 'Required for static accounts by the partner bank.'],
          ['amount', 'integer', false, 'Dynamic only: expected amount in kobo.'],
          ['expires_in', 'integer', false, 'Dynamic only: seconds. Default 1800.'],
          ['reference', 'string', false, 'Your ID (user ID, student ID).'],
        ],
        call: { method: 'POST', path: '/virtual-accounts', body: { type: 'static', customer: { email: 'ada@example.com', name: 'Ada Obi', bvn: '22222222222' }, reference: 'user_4412' } },
        response: j({ id: 'va_01JF9...', object: 'virtual_account', type: 'static', account_number: '9912345678', account_name: 'PayLab/Ade Stores - Ada Obi', bank_name: 'PayLab Test Bank', reference: 'user_4412', status: 'active', expires_at: null, mode: 'test', created_at: '2026-12-06T19:00:00Z' }),
      },
      { t: 'endpoint', method: 'GET', path: '/virtual-accounts/{id}', summary: 'Get a virtual account and its totals.', call: { method: 'GET', path: '/virtual-accounts/va_01JF9' }, response: j({ id: 'va_01JF9...', account_number: '9912345678', total_received: 2500000, status: 'active' }) },
      { t: 'endpoint', method: 'GET', path: '/virtual-accounts/{id}/credits', summary: 'List transfers received.', call: { method: 'GET', path: '/virtual-accounts/va_01JF9/credits' }, response: j({ data: [{ id: 'crd_01...', amount: 2500000, sender_name: 'Chioma Okeke', sender_bank: 'GTBank', session_id: '000014261206...', received_at: '2026-12-06T19:10:00Z' }], has_more: false }) },
    ],
  },
  {
    slug: 'api-payouts',
    group: 'API reference',
    title: 'Payouts',
    lead: 'Send money from your PayLab balance to any Nigerian bank account.',
    blocks: [
      {
        t: 'endpoint',
        method: 'POST',
        path: '/payouts',
        summary: 'Send one payout. Your balance is reserved at once; the payout finishes when the recipient bank confirms.',
        params: [
          ['amount', 'integer', true, 'In kobo. Minimum 10000.'],
          ['bank_code', 'string', true, 'From `GET /banks`.'],
          ['account_number', 'string', true, '10-digit NUBAN.'],
          ['reference', 'string', true, 'Your unique ID. Same as idempotency for payouts.'],
          ['narration', 'string', false, 'Up to 60 characters, shown on the recipient\'s statement.'],
          ['account_name', 'string', false, 'If set, payout fails with `name_mismatch` when the bank name differs.'],
        ],
        call: { method: 'POST', path: '/payouts', body: { amount: 500000, bank_code: '058', account_number: '0123456789', narration: 'Vendor settlement', reference: 'po_vendor_88' } },
        response: j({ id: 'po_01JF9...', object: 'payout', reference: 'po_vendor_88', amount: 500000, fee: 1000, status: 'processing', recipient: { bank_code: '058', account_number: '0123456789', account_name: 'TEST BENEFICIARY' }, created_at: '2026-12-06T19:45:00Z' }),
      },
      {
        t: 'endpoint',
        method: 'POST',
        path: '/payouts/bulk',
        summary: 'Send up to 1,000 payouts in one call. Each item succeeds or fails on its own.',
        call: { method: 'POST', path: '/payouts/bulk', body: { reference: 'batch_2026-12-06', payouts: [{ amount: 500000, bank_code: '058', account_number: '0123456789', reference: 'po_1' }] } },
        response: j({ id: 'pob_01JF9...', object: 'payout_batch', reference: 'batch_2026-12-06', count: 1, total: 500000, accepted: 1, items: [{ reference: 'po_1', payout: 'po_01JF9...', status: 'succeeded', error: null }] }),
      },
      { t: 'endpoint', method: 'GET', path: '/payouts/{id}', summary: 'Get a payout.', call: { method: 'GET', path: '/payouts/po_01JF9' }, response: j({ id: 'po_01JF9...', status: 'succeeded', completed_at: '2026-12-06T19:45:03Z' }) },
      { t: 'note', kind: 'warn', text: 'If a payout times out, never send a new one with a new reference. Retry with the same reference or check `GET /payouts/{id}`. PayLab will not send the same reference twice.' },
    ],
  },
  {
    slug: 'api-accounts',
    group: 'API reference',
    title: 'Banks and account lookup',
    lead: 'Get bank codes and check the name on an account before paying it.',
    blocks: [
      { t: 'endpoint', method: 'GET', path: '/banks', summary: 'List supported banks and their codes.', call: { method: 'GET', path: '/banks' }, response: j({ data: [{ code: '058', name: 'GTBank' }, { code: '044', name: 'Access Bank' }] }) },
      {
        t: 'endpoint',
        method: 'POST',
        path: '/accounts/resolve',
        summary: 'Name enquiry: return the account name for a bank account.',
        call: { method: 'POST', path: '/accounts/resolve', body: { bank_code: '058', account_number: '0000000001' }, idempotent: false },
        response: j({ account_name: 'Test Customer', account_number: '0000000001', bank_code: '058' }),
      },
    ],
  },
  {
    slug: 'api-refunds',
    group: 'API reference',
    title: 'Refunds',
    lead: 'Return all or part of a succeeded payment to the customer.',
    blocks: [
      {
        t: 'endpoint',
        method: 'POST',
        path: '/refunds',
        summary: 'Create a refund. Comes out of your available balance.',
        params: [
          ['payment', 'string', true, 'Payment ID or your reference.'],
          ['amount', 'integer', false, 'In kobo. Default: full amount.'],
          ['reason', 'string', false, 'Shown in your dashboard.'],
        ],
        call: { method: 'POST', path: '/refunds', body: { payment: 'order_1001', amount: 1500000, reason: 'Item out of stock' } },
        response: j({ id: 'rf_01JF9...', object: 'refund', payment: 'pay_01JF8Z6Q3W8K2N', amount: 1500000, status: 'pending' }),
      },
    ],
  },
  {
    slug: 'api-customers',
    group: 'API reference',
    title: 'Customers',
    lead: 'PayLab creates a customer the first time an email pays you. You can also create them yourself.',
    blocks: [
      { t: 'endpoint', method: 'POST', path: '/customers', summary: 'Create or update a customer by email.', call: { method: 'POST', path: '/customers', body: { email: 'ada@example.com', name: 'Ada Obi', phone: '+2348012345678' } }, response: j({ id: 'cus_01JF9...', email: 'ada@example.com', name: 'Ada Obi' }) },
      { t: 'endpoint', method: 'GET', path: '/customers/{id}', summary: 'Get a customer.', call: { method: 'GET', path: '/customers/cus_01JF9' }, response: j({ id: 'cus_01JF9...', email: 'ada@example.com', total_paid: 9200000 }) },
    ],
  },
  {
    slug: 'api-balance',
    group: 'API reference',
    title: 'Balance and settlements',
    lead: 'See what PayLab holds for you and when it will be paid out.',
    blocks: [
      { t: 'endpoint', method: 'GET', path: '/balance', summary: 'Available and pending balances, straight from the ledger.', call: { method: 'GET', path: '/balance' }, response: j({ currency: 'NGN', available: 84231000, pending: 43690000, reserved: 0, mode: 'test' }) },
      { t: 'endpoint', method: 'GET', path: '/settlements', summary: 'List settlements to your bank account.', call: { method: 'GET', path: '/settlements' }, response: j({ data: [{ id: 'st_01...', amount: 412000000, fees: 3502000, status: 'paid', paid_at: '2026-12-05T17:00:00Z' }], has_more: false }) },
    ],
  },
  {
    slug: 'api-subaccounts',
    group: 'API reference',
    title: 'Subaccounts',
    lead: 'Sellers, vendors or branches that get a share of payments.',
    blocks: [
      { t: 'endpoint', method: 'POST', path: '/subaccounts', summary: 'Create a subaccount.', call: { method: 'POST', path: '/subaccounts', body: { business_name: 'Mama Put Kitchen', bank_code: '058', account_number: '0123456789' } }, response: j({ id: 'sub_01JF...', business_name: 'Mama Put Kitchen', account_name: 'MAMA PUT KITCHEN', status: 'active' }) },
    ],
  },
  {
    slug: 'api-sandbox',
    group: 'API reference',
    title: 'Sandbox endpoints',
    lead: 'Test-mode only endpoints that drive the simulated bank. They return 404 with live keys.',
    blocks: [
      { t: 'endpoint', method: 'POST', path: '/test/virtual-accounts/{account_number}/credit', summary: 'Simulate a bank transfer into a virtual account.', call: { method: 'POST', path: '/test/virtual-accounts/9912345678/credit', body: { amount: 2500000, sender_name: 'Chioma Okeke' } }, response: j({ credited: true, credit: { id: 'crd_01...', amount: 2500000, sender_name: 'Chioma Okeke' }, payment: { id: 'pay_01JF...', status: 'succeeded' } }) },
      { t: 'endpoint', method: 'POST', path: '/test/payments/{id}/complete', summary: 'Force a payment outcome.', params: [['outcome', 'string', true, '`succeeded`, `failed` or `timeout`.']], call: { method: 'POST', path: '/test/payments/pay_01JF8Z6Q3W8K2N/complete', body: { outcome: 'succeeded' } }, response: j({ id: 'pay_01JF8Z6Q3W8K2N', status: 'succeeded' }) },
      { t: 'endpoint', method: 'POST', path: '/test/payouts/{id}/complete', summary: 'Force a payout outcome.', params: [['outcome', 'string', true, '`succeeded`, `failed` or `reversed`.']], call: { method: 'POST', path: '/test/payouts/po_01JF9/complete', body: { outcome: 'reversed' } }, response: j({ id: 'po_01JF9...', status: 'reversed' }) },
    ],
  },
];

export const groups = Array.from(new Set(docs.map((d) => d.group)));
