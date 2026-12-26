-- 0013: shed management (additive). Canonical shed codes in cows.shed are 'HR' (Shed A – HR) and 'LR' (Shed B – LR).
-- Existing rows are NOT modified: any other/blank value is shown as "Shed Not Assigned" until an administrator verifies it.
CREATE TABLE IF NOT EXISTS cow_shed_transfers (
  id            TEXT PRIMARY KEY,
  company_id    TEXT NOT NULL,
  cow_id        TEXT NOT NULL,
  previous_shed TEXT,
  new_shed      TEXT NOT NULL CHECK (new_shed IN ('HR','LR')),
  transfer_date TEXT NOT NULL,
  reason        TEXT,
  admin_name    TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_shed_transfers_cow ON cow_shed_transfers(cow_id, transfer_date);
