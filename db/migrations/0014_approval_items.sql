-- 0014: general approval workflow (additive). The payment-vote tables (approval_requests/approval_votes) are untouched.
CREATE TABLE IF NOT EXISTS approval_items (
  id             TEXT PRIMARY KEY,
  company_id     TEXT NOT NULL,
  title          TEXT NOT NULL,
  approval_type  TEXT NOT NULL DEFAULT 'other',
  module         TEXT,
  description    TEXT,
  amount         REAL,
  requested_by   TEXT NOT NULL,
  request_date   TEXT NOT NULL,
  status         TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','submitted','approved','rejected','cancelled')),
  approver       TEXT,
  decision_date  TEXT,
  remarks        TEXT,
  attachments    TEXT,
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_approval_items_status ON approval_items(company_id, status);
CREATE TABLE IF NOT EXISTS approval_item_history (
  id          TEXT PRIMARY KEY,
  item_id     TEXT NOT NULL,
  action      TEXT NOT NULL,
  from_status TEXT,
  to_status   TEXT,
  actor       TEXT,
  remarks     TEXT,
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_approval_hist_item ON approval_item_history(item_id, created_at);
