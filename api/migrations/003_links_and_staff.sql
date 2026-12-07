-- Phase 7: payment links and PayLab staff access to the admin console.

CREATE TABLE payment_links (
  id           TEXT PRIMARY KEY,
  business_id  TEXT NOT NULL REFERENCES businesses(id),
  mode         mode NOT NULL,
  slug         TEXT NOT NULL UNIQUE,
  name         TEXT NOT NULL,
  description  TEXT,
  amount       BIGINT CHECK (amount IS NULL OR amount > 0),   -- NULL: customer chooses the amount
  active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX payment_links_business ON payment_links (business_id, mode, id DESC);

-- NULL for merchants. Staff roles: super_admin, compliance, operations, support.
ALTER TABLE users ADD COLUMN staff_role TEXT
  CHECK (staff_role IS NULL OR staff_role IN ('super_admin', 'compliance', 'operations', 'support'));
