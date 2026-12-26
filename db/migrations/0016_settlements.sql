-- 0016: bill/invoice settlements (additive). Each partial payment is a row; reversing marks it reversed (never deleted).
CREATE TABLE IF NOT EXISTS settlements (
  id              TEXT PRIMARY KEY,
  company_id      TEXT NOT NULL,
  doc_type        TEXT NOT NULL CHECK (doc_type IN ('bill','invoice')),
  doc_id          TEXT NOT NULL,
  amount          REAL NOT NULL CHECK (amount > 0),
  paid_on         TEXT NOT NULL,
  method          TEXT,
  reference       TEXT,
  notes           TEXT,
  status          TEXT NOT NULL DEFAULT 'posted' CHECK (status IN ('posted','reversed')),
  reversed_reason TEXT,
  reversed_at     TEXT,
  admin_name      TEXT,
  created_at      TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_settlements_doc ON settlements(doc_type, doc_id);
