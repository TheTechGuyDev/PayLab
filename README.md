# PayLab

API-first payment infrastructure for Nigerian platforms: e-commerce, SaaS, marketplaces, fintech apps, ride-hailing, schools, events and more.

> **Simulation only.** PayLab does not move real money. Live payments will only start after CBN authorisation (regulatory sandbox or PSSP licence) and a licensed partner bank.

## Repository layout

| Folder | What it is | Status |
| --- | --- | --- |
| `web/` | Next.js frontend: merchant dashboard, admin console, docs (Phase 3) | Phases 1 and 2 done, sample data |
| `api/` | NestJS backend with PostgreSQL and Redis | Phases 4 to 6 |
| `plugins/woocommerce/` | WooCommerce payment plugin (PHP) | Phase 8 |
| `sdks/flutter/` | Flutter/Dart SDK for mobile apps such as NOVA | Phase 8 |

## Build phases

1. Merchant dashboard (sample data) ✅
2. Admin console (sample data) ✅
3. Checkout page, payment links page, developer docs
4. Backend: sign-in, API keys, ledger
5. Backend: payments, simulated bank accounts, webhooks
6. Backend: payouts, refunds, settlements, reconciliation
7. Connect the frontend to the backend
8. WooCommerce plugin, Flutter SDK, end-to-end tests

## Run the frontend locally

```bash
cd web
npm install
npm run dev
```

Open http://localhost:3000. The merchant dashboard is at `/dashboard`, the admin console at `/admin`.

## Preview on GitHub Pages

The workflow in `.github/workflows/deploy-pages.yml` builds `web/` and publishes it on every push to `main`.

One-time setup: in the repo go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.

Preview URL: `https://thetechguydev.github.io/PayLab/`

## Money and data rules

- All amounts are integers in kobo (₦1 = 100 kobo).
- Sample data lives in `web/src/lib/mock-*.ts` and is replaced by API calls in Phase 7.
