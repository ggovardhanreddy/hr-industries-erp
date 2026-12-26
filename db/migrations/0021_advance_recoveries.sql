-- 0021: record exactly which advances each paid salary recovered, so balances reconcile and a cancel can reverse. Additive only.
CREATE TABLE IF NOT EXISTS salary_advance_recoveries (
  id                TEXT PRIMARY KEY,
  company_id        TEXT NOT NULL,
  salary_payment_id TEXT NOT NULL REFERENCES salary_payments(id) ON DELETE RESTRICT,
  advance_id        TEXT NOT NULL REFERENCES salary_advances(id) ON DELETE RESTRICT,
  amount            REAL NOT NULL CHECK (amount > 0),
  reversed_at       TEXT,
  created_at        TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_adv_rec_salary ON salary_advance_recoveries(salary_payment_id);
