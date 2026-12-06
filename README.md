# PayLab

API-first payment infrastructure for Nigerian platforms: e-commerce, SaaS, marketplaces, fintech apps, ride-hailing, schools, events and more.

> **Simulation only.** PayLab does not move real money. Live payments will only start after CBN authorisation (regulatory sandbox or PSSP licence) and a licensed partner bank.

## Repository layout

| Folder | What it is | Status |
| --- | --- | --- |
| `web/` | Next.js frontend: merchant dashboard, admin console, checkout, payment links, API docs | Phases 1 to 3 done, sample data |
| `api/` | NestJS backend with PostgreSQL | Phases 4 to 6 done: auth, keys, ledger, payments, virtual accounts, webhooks, payouts, refunds, settlements |
| `plugins/woocommerce/` | WooCommerce payment plugin (PHP) | Phase 8 |
| `sdks/flutter/` | Flutter/Dart SDK for mobile apps such as NOVA | Phase 8 |

## Build phases

1. Merchant dashboard (sample data) ✅
2. Admin console (sample data) ✅
3. Checkout page, payment links page, developer docs ✅
4. Backend: sign-in, API keys, ledger ✅
5. Backend: payments, simulated bank accounts, webhooks ✅
6. Backend: payouts, refunds, settlements ✅
7. Connect the frontend to the backend
8. WooCommerce plugin, Flutter SDK, end-to-end tests

## Run the frontend locally

```bash
cd web
npm install
npm run dev
```

Open http://localhost:3000. The merchant dashboard is at `/dashboard`, the admin console at `/admin`.

## Run the API locally

Needs Node 22 and PostgreSQL 16.

```bash
cd api
cp .env.example .env        # then set your own secrets
npm install
npm run build
npm run migrate
npm start                   # http://localhost:8080/health
npm test                    # uses DATABASE_URL, default postgres://paylab:paylab@localhost:5432/paylab_test
```

What Phase 4 gives you:

- `POST /auth/signup`, `POST /auth/login`, `POST /auth/login/2fa`
- `GET /dashboard/me`, two-factor setup, API key list, roll and IP allowlist, balances, request logs
- Payments with a dynamic account per payment, hosted checkout endpoints, static virtual accounts per user
- Payouts (single and bulk) with name checks, refunds, marketplace splits, daily settlement
- Signed webhooks with retries for 3 days, and a simulated bank with magic values (see /docs/test-mode)
- Background jobs in the API process: webhooks every 3 s, bank checks every 15 s, settlement daily at 17:00 Lagos
- Double-entry ledger: balanced entries enforced by the database, append-only history, no merchant overdrafts
- Idempotency-Key support on every POST under `/v1`, hashed API keys, scrypt passwords, account lockout, hash-chained audit log

## Deploy the API to Fly.io (when ready)

The $1 Fly starter credit runs the API (machines stop when idle). Keep the database on Neon's free plan so it doesn't use the credit.

```bash
cd api
fly launch --no-deploy          # accept the existing fly.toml
# Database: create a free Postgres on neon.tech (no card) and copy its connection string
fly secrets set DATABASE_URL=... JWT_SECRET=... ENCRYPTION_KEY=... CORS_ORIGINS=https://thetechguydev.github.io
fly deploy
```

## Preview on GitHub Pages

The workflow in `.github/workflows/deploy-pages.yml` builds `web/` and publishes it on every push to `main`.

One-time setup: in the repo go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.

Preview URL: `https://thetechguydev.github.io/PayLab/`

## Money and data rules

- All amounts are integers in kobo (₦1 = 100 kobo).
- Sample data lives in `web/src/lib/mock-*.ts` and is replaced by API calls in Phase 7.
