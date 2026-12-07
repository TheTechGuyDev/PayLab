-- Emails waiting to go out (receipts and notices). Sent by the background worker with retries.
CREATE TABLE email_outbox (
  id              TEXT PRIMARY KEY,
  business_id     TEXT REFERENCES businesses(id),
  mode            mode NOT NULL,
  kind            TEXT NOT NULL,                 -- payment_receipt, payment_merchant_alert
  dedupe_key      TEXT NOT NULL UNIQUE,          -- one email per kind per payment, ever
  to_email        TEXT NOT NULL,
  subject         TEXT NOT NULL,
  html            TEXT NOT NULL,
  text            TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed', 'skipped')),
  attempts        INT NOT NULL DEFAULT 0,
  last_error      TEXT,
  provider_id     TEXT,
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at         TIMESTAMPTZ
);
CREATE INDEX email_outbox_due ON email_outbox (next_attempt_at) WHERE status = 'pending';
