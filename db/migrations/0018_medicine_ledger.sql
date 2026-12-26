-- 0018: medicine ledger support (additive). Existing records are untouched.
ALTER TABLE medicine_items ADD COLUMN IF NOT EXISTS precautions TEXT;
ALTER TABLE medicine_items ADD COLUMN IF NOT EXISTS instructions TEXT;
-- Retry protection: a client-supplied key can be used for one administration only.
CREATE TABLE IF NOT EXISTS medicine_admin_keys (
  company_id        TEXT NOT NULL,
  idempotency_key   TEXT NOT NULL,
  administration_id TEXT NOT NULL,
  created_at        TEXT NOT NULL,
  PRIMARY KEY (company_id, idempotency_key)
);
-- Stock removed for a reason other than treatment: wastage, expired/quarantined, authorised adjustment (+ or -).
CREATE TABLE IF NOT EXISTS medicine_adjustments (
  id           TEXT PRIMARY KEY,
  company_id   TEXT NOT NULL,
  medicine_id  TEXT NOT NULL,
  batch_id     TEXT,
  kind         TEXT NOT NULL CHECK (kind IN ('wastage','expired','adjustment')),
  quantity     REAL NOT NULL CHECK (quantity <> 0),   -- negative removes stock, positive adds (adjustment only)
  reason       TEXT NOT NULL,
  adjusted_on  TEXT NOT NULL,
  admin_name   TEXT,
  created_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_med_adj_med ON medicine_adjustments(medicine_id, adjusted_on);
