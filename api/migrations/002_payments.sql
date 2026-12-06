-- Phases 5 and 6: customers, payments, virtual accounts, inbound credits,
-- payouts, refunds, settlements, subaccounts, events and webhooks.

ALTER TABLE businesses
  ADD COLUMN settlement_bank_code TEXT,
  ADD COLUMN settlement_account_number TEXT,
  ADD COLUMN settlement_account_name TEXT;

CREATE TABLE customers (
  id           TEXT PRIMARY KEY,
  business_id  TEXT NOT NULL REFERENCES businesses(id),
  mode         mode NOT NULL,
  email        TEXT NOT NULL,
  name         TEXT,
  phone        TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX customers_email ON customers (business_id, mode, lower(email));

CREATE TABLE subaccounts (
  id              TEXT PRIMARY KEY,
  business_id     TEXT NOT NULL REFERENCES businesses(id),
  mode            mode NOT NULL,
  business_name   TEXT NOT NULL,
  bank_code       TEXT NOT NULL,
  account_number  TEXT NOT NULL,
  account_name    TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE settlements (
  id           TEXT PRIMARY KEY,
  business_id  TEXT NOT NULL REFERENCES businesses(id),
  mode         mode NOT NULL,
  amount       BIGINT NOT NULL CHECK (amount >= 0),
  payments     INT NOT NULL,
  payout_id    TEXT,
  status       TEXT NOT NULL CHECK (status IN ('settled_to_balance', 'paying', 'paid', 'failed')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  paid_at      TIMESTAMPTZ
);

CREATE TABLE payments (
  id                TEXT PRIMARY KEY,
  business_id       TEXT NOT NULL REFERENCES businesses(id),
  mode              mode NOT NULL,
  reference         TEXT NOT NULL,
  amount            BIGINT NOT NULL CHECK (amount > 0),
  amount_received   BIGINT,
  currency          TEXT NOT NULL DEFAULT 'NGN',
  email             TEXT NOT NULL,
  customer_id       TEXT REFERENCES customers(id),
  status            TEXT NOT NULL CHECK (status IN (
                      'pending', 'processing', 'succeeded', 'failed', 'expired',
                      'requires_review', 'partially_refunded', 'refunded')),
  channel           TEXT CHECK (channel IN ('bank_transfer', 'virtual_account', 'card')),
  fee               BIGINT NOT NULL DEFAULT 0,
  refunded_amount   BIGINT NOT NULL DEFAULT 0,
  split             JSONB,
  fee_bearer        TEXT NOT NULL DEFAULT 'platform' CHECK (fee_bearer IN ('platform', 'subaccount')),
  callback_url      TEXT,
  metadata          JSONB NOT NULL DEFAULT '{}',
  failure_reason    TEXT,
  settlement_id     TEXT REFERENCES settlements(id),
  expires_at        TIMESTAMPTZ,
  processing_since  TIMESTAMPTZ,
  paid_at           TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (business_id, mode, reference)
);
CREATE INDEX payments_business ON payments (business_id, mode, id DESC);
CREATE INDEX payments_unsettled ON payments (mode, business_id) WHERE settlement_id IS NULL AND paid_at IS NOT NULL;

CREATE TABLE virtual_accounts (
  id               TEXT PRIMARY KEY,
  business_id      TEXT NOT NULL REFERENCES businesses(id),
  mode             mode NOT NULL,
  type             TEXT NOT NULL CHECK (type IN ('static', 'dynamic')),
  account_number   TEXT NOT NULL UNIQUE,
  account_name     TEXT NOT NULL,
  bank_name        TEXT NOT NULL,
  customer_id      TEXT REFERENCES customers(id),
  payment_id       TEXT REFERENCES payments(id),
  reference        TEXT,
  expected_amount  BIGINT,
  total_received   BIGINT NOT NULL DEFAULT 0,
  metadata         JSONB NOT NULL DEFAULT '{}',
  status           TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'closed')),
  expires_at       TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX virtual_accounts_business ON virtual_accounts (business_id, mode, id DESC);
CREATE UNIQUE INDEX virtual_accounts_reference ON virtual_accounts (business_id, mode, reference) WHERE reference IS NOT NULL AND type = 'static';

CREATE TABLE inbound_credits (
  id                  TEXT PRIMARY KEY,
  virtual_account_id  TEXT NOT NULL REFERENCES virtual_accounts(id),
  session_id          TEXT NOT NULL UNIQUE,   -- NIP session ID: the bank's unique transfer ID
  amount              BIGINT NOT NULL CHECK (amount > 0),
  sender_name         TEXT,
  sender_bank         TEXT,
  payment_id          TEXT REFERENCES payments(id),
  received_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE payout_batches (
  id           TEXT PRIMARY KEY,
  business_id  TEXT NOT NULL REFERENCES businesses(id),
  mode         mode NOT NULL,
  reference    TEXT NOT NULL,
  count        INT NOT NULL,
  total        BIGINT NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (business_id, mode, reference)
);

CREATE TABLE payouts (
  id              TEXT PRIMARY KEY,
  business_id     TEXT NOT NULL REFERENCES businesses(id),
  mode            mode NOT NULL,
  reference       TEXT NOT NULL,
  batch_id        TEXT REFERENCES payout_batches(id),
  purpose         TEXT NOT NULL DEFAULT 'transfer' CHECK (purpose IN ('transfer', 'refund', 'settlement', 'split')),
  amount          BIGINT NOT NULL CHECK (amount > 0),
  fee             BIGINT NOT NULL DEFAULT 0,
  bank_code       TEXT NOT NULL,
  account_number  TEXT NOT NULL,
  account_name    TEXT NOT NULL,
  narration       TEXT,
  status          TEXT NOT NULL CHECK (status IN ('processing', 'succeeded', 'failed', 'reversed')),
  failure_reason  TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at    TIMESTAMPTZ,
  UNIQUE (business_id, mode, reference)
);
CREATE INDEX payouts_business ON payouts (business_id, mode, id DESC);
CREATE INDEX payouts_processing ON payouts (created_at) WHERE status = 'processing';

CREATE TABLE refunds (
  id            TEXT PRIMARY KEY,
  business_id   TEXT NOT NULL REFERENCES businesses(id),
  mode          mode NOT NULL,
  payment_id    TEXT NOT NULL REFERENCES payments(id),
  payout_id     TEXT REFERENCES payouts(id),
  amount        BIGINT NOT NULL CHECK (amount > 0),
  reason        TEXT,
  status        TEXT NOT NULL CHECK (status IN ('pending', 'processed', 'failed')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at  TIMESTAMPTZ
);
CREATE INDEX refunds_business ON refunds (business_id, mode, id DESC);

CREATE TABLE events (
  id           TEXT PRIMARY KEY,
  business_id  TEXT NOT NULL REFERENCES businesses(id),
  mode         mode NOT NULL,
  type         TEXT NOT NULL,
  data         JSONB NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX events_business ON events (business_id, mode, id DESC);

CREATE TABLE webhook_endpoints (
  id           TEXT PRIMARY KEY,
  business_id  TEXT NOT NULL REFERENCES businesses(id),
  mode         mode NOT NULL,
  url          TEXT NOT NULL,
  secret_enc   TEXT NOT NULL,
  events       TEXT[] NOT NULL DEFAULT '{}',   -- empty = all events
  active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE webhook_deliveries (
  id               TEXT PRIMARY KEY,
  event_id         TEXT NOT NULL REFERENCES events(id),
  endpoint_id      TEXT NOT NULL REFERENCES webhook_endpoints(id),
  attempts         INT NOT NULL DEFAULT 0,
  status           TEXT NOT NULL CHECK (status IN ('pending', 'delivered', 'failed')),
  http_status      INT,
  last_error       TEXT,
  next_attempt_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  delivered_at     TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX webhook_deliveries_due ON webhook_deliveries (next_attempt_at) WHERE status = 'pending';
