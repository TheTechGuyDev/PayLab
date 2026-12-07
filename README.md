# PayLab

API-first payment infrastructure for Nigerian platforms: e-commerce, SaaS, marketplaces, fintech apps, ride-hailing, schools, events and more.

> **Simulation only.** PayLab does not move real money. Live payments will only start after CBN authorisation (regulatory sandbox or PSSP licence) and a licensed partner bank.

## Repository layout

| Folder | What it is |
| --- | --- |
| `web/` | Next.js frontend: landing page, pricing, merchant dashboard, admin console, checkout, payment links, API docs |
| `api/` | NestJS API with PostgreSQL: auth, keys, double-entry ledger, payments, virtual accounts, webhooks, payouts, refunds, settlements, admin |
| `plugins/woocommerce/` | WooCommerce payment plugin (classic and block checkout, HPOS) |
| `sdks/dart/paylab` | Dart server SDK with webhook verification |
| `sdks/flutter/paylab_flutter` | Flutter checkout for apps such as NOVA |
| `examples/nova-supabase` | Supabase Edge Functions: create, verify and webhook for wallet top-ups |
| `scripts/e2e-smoke.mjs` | End-to-end test of the whole money flow against any running API |

## Build phases

1. Merchant dashboard ✅
2. Admin console ✅
3. Checkout page, payment links page, developer docs ✅
4. Backend: sign-in, API keys, ledger ✅
5. Backend: payments, simulated bank accounts, webhooks ✅
6. Backend: payouts, refunds, settlements ✅
7. Frontend connected to the backend ✅
8. WooCommerce plugin, Dart and Flutter SDKs, end-to-end test ✅

## Run everything locally

Needs Node 22 and PostgreSQL 16.

```bash
# API
cd api
cp .env.example .env            # set your own secrets, see below
npm install && npm run build
npm run migrate
npm start                       # http://localhost:8080/health

# Frontend, pointed at the local API
cd ../web
npm install
NEXT_PUBLIC_API_URL=http://localhost:8080 npm run dev   # http://localhost:3000
```

Set `CORS_ORIGINS=http://localhost:3000` in `api/.env` so the browser can call the API.

Tests and the smoke test:

```bash
cd api && npm test                                  # 56 tests, needs a paylab_test database
API_URL=http://localhost:8080 node scripts/e2e-smoke.mjs   # from the repo root
```

The smoke test signs up a merchant, takes a transfer, a card payment and an underpayment, checks signed webhooks, settles, pays out and refunds. For local runs start the API with `ALLOW_PRIVATE_WEBHOOKS=true` so it can deliver to the test's local receiver.

### Secrets

| Variable | How to make it |
| --- | --- |
| `DATABASE_URL` | Your Postgres connection string |
| `JWT_SECRET` | `openssl rand -hex 32` |
| `ENCRYPTION_KEY` | `openssl rand -base64 32` (must be 32 bytes, base64) |
| `CORS_ORIGINS` | Comma separated, for example `https://thetechguydev.github.io` |
| `WEB_URL` | Where checkout pages live. Defaults to the GitHub Pages URL |
| `BREVO_API_KEY`, `EMAIL_FROM`, `EMAIL_FROM_NAME` | Optional. Sends branded payment receipts to payers and merchants through Brevo. Without them, receipts are skipped |

The API refuses to start if any of the first three are missing or malformed.

## Admin console access

Staff can't be created from the web. After a person signs up, run on the server:

```bash
node dist/scripts/make-staff.js you@example.com super_admin   # or compliance, operations, support
# On Fly: fly ssh console -C "node dist/scripts/make-staff.js you@example.com super_admin"
```

Then sign in at `/login/?next=admin`.

## Deploy

**Database:** a free Postgres on [neon.tech](https://neon.tech) (no card). Copy the connection string.

**API on Fly.io** (the $1 starter credit is enough; machines stop when idle):

```bash
cd api
fly launch --no-deploy     # keep the existing fly.toml; pick another app name if paylab-api is taken
fly secrets set DATABASE_URL=... JWT_SECRET=... ENCRYPTION_KEY=... CORS_ORIGINS=https://thetechguydev.github.io
fly deploy                 # runs migrations, then starts the API
```

Because machines stop when idle, webhook retries and the 5 pm settlement run when the API next wakes. Use the dashboard's "Run test settlement" button meanwhile.

**Frontend on GitHub Pages:** the workflow in `.github/workflows/deploy-pages.yml` publishes `web/` on every push to `main`. One-time setup: **Settings, Pages, Source: GitHub Actions**. If your Fly app is not called `paylab-api`, add a repository variable `PAYLAB_API_URL` (Settings, Secrets and variables, Actions, Variables) with your API URL.

Preview: https://thetechguydev.github.io/PayLab/ . Without the API, use "Explore the demo" on the sign-in page.

## Money and data rules

- All amounts are integers in kobo (₦1 = 100 kobo).
- The ledger is double-entry, enforced by the database, and append-only.
- Every POST under `/v1` accepts an `Idempotency-Key`.
