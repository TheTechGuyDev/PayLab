-- PayLab foundation: businesses, users, API keys, double-entry ledger,
-- idempotency, request logs and audit log.
-- Money is always BIGINT kobo. Ledger tables are append-only.

CREATE TYPE mode AS ENUM ('test', 'live');

CREATE TABLE businesses (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  industry      TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'pending_kyc'
                CHECK (status IN ('pending_kyc', 'active', 'restricted', 'suspended')),
  kyc_tier      SMALLINT NOT NULL DEFAULT 1 CHECK (kyc_tier BETWEEN 1 AND 3),
  live_enabled  BOOLEAN NOT NULL DEFAULT FALSE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id                TEXT PRIMARY KEY,
  email             TEXT NOT NULL,
  first_name        TEXT NOT NULL,
  last_name         TEXT NOT NULL,
  password_hash     TEXT NOT NULL,
  totp_secret_enc   TEXT,
  totp_enabled      BOOLEAN NOT NULL DEFAULT FALSE,
  failed_logins     INT NOT NULL DEFAULT 0,
  locked_until      TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_unique ON users (lower(email));

CREATE TABLE memberships (
  user_id      TEXT NOT NULL REFERENCES users(id),
  business_id  TEXT NOT NULL REFERENCES businesses(id),
  role         TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'finance', 'developer', 'support')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, business_id)
);

CREATE TABLE api_keys (
  id            TEXT PRIMARY KEY,
  business_id   TEXT NOT NULL REFERENCES businesses(id),
  mode          mode NOT NULL,
  kind          TEXT NOT NULL CHECK (kind IN ('public', 'secret')),
  key_hash      TEXT NOT NULL UNIQUE,      -- sha256 of the full key; the key itself is never stored
  display       TEXT NOT NULL,             -- e.g. sk_test_51b8...9f45
  ip_allowlist  TEXT[] NOT NULL DEFAULT '{}',
  last_used_at  TIMESTAMPTZ,
  revoked_at    TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX api_keys_business ON api_keys (business_id, mode, kind) WHERE revoked_at IS NULL;

-- ---------------------------------------------------------------------------
-- Ledger
-- ---------------------------------------------------------------------------

CREATE TABLE ledger_accounts (
  id            TEXT PRIMARY KEY,
  business_id   TEXT REFERENCES businesses(id),  -- NULL = PayLab platform account
  mode          mode NOT NULL,
  kind          TEXT NOT NULL CHECK (kind IN (
                  'merchant_pending', 'merchant_available', 'merchant_reserve',
                  'bank_settlement', 'payout_clearing', 'fee_revenue')),
  normal_side   TEXT NOT NULL CHECK (normal_side IN ('debit', 'credit')),
  currency      TEXT NOT NULL DEFAULT 'NGN',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ledger_accounts_unique
  ON ledger_accounts (COALESCE(business_id, '__platform__'), mode, kind, currency);

CREATE TABLE journal_entries (
  id           TEXT PRIMARY KEY,
  mode         mode NOT NULL,
  event_type   TEXT NOT NULL,
  source_id    TEXT NOT NULL,
  memo         TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (event_type, source_id)          -- the same event can never be posted twice
);

CREATE TABLE ledger_postings (
  id          BIGSERIAL PRIMARY KEY,
  entry_id    TEXT NOT NULL REFERENCES journal_entries(id),
  account_id  TEXT NOT NULL REFERENCES ledger_accounts(id),
  direction   TEXT NOT NULL CHECK (direction IN ('debit', 'credit')),
  amount      BIGINT NOT NULL CHECK (amount > 0)
);
CREATE INDEX ledger_postings_entry ON ledger_postings (entry_id);
CREATE INDEX ledger_postings_account ON ledger_postings (account_id);

-- Cached balance per account: sum(debits) - sum(credits). Updated in the same
-- transaction as the postings, and can always be rebuilt from postings.
CREATE TABLE ledger_balances (
  account_id  TEXT PRIMARY KEY REFERENCES ledger_accounts(id),
  net_debit   BIGINT NOT NULL DEFAULT 0,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Every journal entry must balance (debits = credits). Checked at COMMIT.
CREATE FUNCTION ledger_check_entry_balanced() RETURNS trigger AS $$
DECLARE
  diff BIGINT;
  lines INT;
BEGIN
  SELECT COALESCE(SUM(CASE WHEN direction = 'debit' THEN amount ELSE -amount END), 0), COUNT(*)
    INTO diff, lines
    FROM ledger_postings WHERE entry_id = NEW.entry_id;
  IF lines < 2 THEN
    RAISE EXCEPTION 'journal entry % has fewer than 2 postings', NEW.entry_id;
  END IF;
  IF diff <> 0 THEN
    RAISE EXCEPTION 'journal entry % does not balance (difference %)', NEW.entry_id, diff;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER ledger_entry_balanced
  AFTER INSERT ON ledger_postings
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION ledger_check_entry_balanced();

-- Append-only: no UPDATE or DELETE on ledger history, ever.
CREATE FUNCTION ledger_forbid_change() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'ledger history is append-only; post a reversing entry instead';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER journal_entries_append_only BEFORE UPDATE OR DELETE ON journal_entries
  FOR EACH ROW EXECUTE FUNCTION ledger_forbid_change();
CREATE TRIGGER ledger_postings_append_only BEFORE UPDATE OR DELETE ON ledger_postings
  FOR EACH ROW EXECUTE FUNCTION ledger_forbid_change();

-- ---------------------------------------------------------------------------
-- API plumbing
-- ---------------------------------------------------------------------------

CREATE TABLE idempotency_keys (
  business_id   TEXT NOT NULL REFERENCES businesses(id),
  mode          mode NOT NULL,
  key           TEXT NOT NULL,
  request_hash  TEXT NOT NULL,
  state         TEXT NOT NULL CHECK (state IN ('processing', 'completed')),
  status_code   INT,
  response      JSONB,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (business_id, mode, key)
);

CREATE TABLE api_request_logs (
  id           TEXT PRIMARY KEY,
  business_id  TEXT REFERENCES businesses(id),
  mode         mode,
  method       TEXT NOT NULL,
  path         TEXT NOT NULL,
  status       INT NOT NULL,
  duration_ms  INT NOT NULL,
  ip           TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX api_request_logs_business ON api_request_logs (business_id, created_at DESC);

CREATE TABLE audit_logs (
  id            BIGSERIAL PRIMARY KEY,
  actor_type    TEXT NOT NULL CHECK (actor_type IN ('user', 'api_key', 'system', 'staff')),
  actor_id      TEXT,
  business_id   TEXT REFERENCES businesses(id),
  action        TEXT NOT NULL,
  target        TEXT,
  ip            TEXT,
  details       JSONB NOT NULL DEFAULT '{}',
  prev_hash     TEXT,
  hash          TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TRIGGER audit_logs_append_only BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION ledger_forbid_change();
