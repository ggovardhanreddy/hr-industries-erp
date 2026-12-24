-- ============================================================
-- HR Industries ERP — D1 SQLite Schema
-- Migration 0001: Initial Schema
-- Compatible with Cloudflare D1 (SQLite)
--
-- Conversion notes from PostgreSQL:
--   - UUID → TEXT NOT NULL
--   - gen_random_uuid() → generated in application code
--   - JSONB → TEXT (store as JSON string)
--   - TIMESTAMPTZ → TEXT (ISO-8601)
--   - BOOLEAN → INTEGER (0/1)
--   - NUMERIC(x,y) → REAL
--   - INET → TEXT
--   - DATE → TEXT
--   - Enums → TEXT with CHECK constraints
--   - auth.users → local `users` table
-- ============================================================

PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

-- ============================================================
-- TABLE 1: users  (replaces auth.users)
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
  id            TEXT NOT NULL PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name     TEXT NOT NULL,
  avatar_url    TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE 2: companies
-- ============================================================
CREATE TABLE IF NOT EXISTS companies (
  id                   TEXT NOT NULL PRIMARY KEY,
  name                 TEXT NOT NULL,
  legal_name           TEXT,
  registration_no      TEXT,
  gst_number           TEXT,
  address              TEXT,
  city                 TEXT,
  state                TEXT,
  country              TEXT NOT NULL DEFAULT 'India',
  phone                TEXT,
  email                TEXT,
  logo_url             TEXT,
  financial_year_start INTEGER NOT NULL DEFAULT 4,
  currency             TEXT NOT NULL DEFAULT 'INR',
  timezone             TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  settings             TEXT NOT NULL DEFAULT '{}',
  created_at           TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at           TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE 3: partners
-- ============================================================
CREATE TABLE IF NOT EXISTS partners (
  id            TEXT NOT NULL PRIMARY KEY,
  company_id    TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  user_id       TEXT REFERENCES users(id) ON DELETE SET NULL,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL,
  phone         TEXT,
  role          TEXT NOT NULL DEFAULT 'partner'
                  CHECK (role IN ('owner', 'partner')),
  capital_share REAL NOT NULL DEFAULT 0
                  CHECK (capital_share >= 0 AND capital_share <= 100),
  permissions   TEXT NOT NULL DEFAULT '[]',
  status        TEXT NOT NULL DEFAULT 'invited'
                  CHECK (status IN ('invited', 'active', 'suspended')),
  invited_at    TEXT,
  joined_at     TEXT,
  avatar_url    TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(company_id, email)
);

-- ============================================================
-- TABLE 4: audit_logs
-- ============================================================
CREATE TABLE IF NOT EXISTS audit_logs (
  id           TEXT NOT NULL PRIMARY KEY,
  company_id   TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  user_id      TEXT REFERENCES users(id) ON DELETE SET NULL,
  partner_name TEXT,
  table_name   TEXT NOT NULL,
  record_id    TEXT NOT NULL,
  action       TEXT NOT NULL
                 CHECK (action IN ('INSERT', 'UPDATE', 'DELETE', 'POST', 'APPROVE', 'REJECT')),
  old_data     TEXT,
  new_data     TEXT,
  diff         TEXT,
  ip_address   TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE 5: accounts
-- ============================================================
CREATE TABLE IF NOT EXISTS accounts (
  id             TEXT NOT NULL PRIMARY KEY,
  company_id     TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  code           TEXT NOT NULL,
  name           TEXT NOT NULL,
  account_type   TEXT NOT NULL
                   CHECK (account_type IN ('asset', 'liability', 'equity', 'revenue', 'expense')),
  parent_id      TEXT REFERENCES accounts(id) ON DELETE RESTRICT,
  industry       TEXT NOT NULL DEFAULT 'shared'
                   CHECK (industry IN ('dairy', 'poultry', 'paper', 'shared')),
  is_bank        INTEGER NOT NULL DEFAULT 0,
  is_cash        INTEGER NOT NULL DEFAULT 0,
  is_receivable  INTEGER NOT NULL DEFAULT 0,
  is_payable     INTEGER NOT NULL DEFAULT 0,
  currency       TEXT NOT NULL DEFAULT 'INR',
  description    TEXT,
  is_active      INTEGER NOT NULL DEFAULT 1,
  created_at     TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at     TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(company_id, code)
);

-- ============================================================
-- TABLE 6: journal_entries
-- ============================================================
CREATE TABLE IF NOT EXISTS journal_entries (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  entry_number    TEXT NOT NULL,
  entry_date      TEXT NOT NULL,
  description     TEXT NOT NULL,
  industry        TEXT NOT NULL DEFAULT 'shared'
                    CHECK (industry IN ('dairy', 'poultry', 'paper', 'shared')),
  reference_type  TEXT,
  reference_id    TEXT,
  status          TEXT NOT NULL DEFAULT 'draft'
                    CHECK (status IN ('draft', 'posted', 'reversed')),
  reversed_by     TEXT REFERENCES journal_entries(id) ON DELETE RESTRICT,
  total_debit     REAL NOT NULL DEFAULT 0,
  total_credit    REAL NOT NULL DEFAULT 0,
  posted_at       TEXT,
  posted_by       TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_by      TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(company_id, entry_number),
  CONSTRAINT je_balanced CHECK (
    status != 'posted'
    OR (ABS(total_debit - total_credit) < 0.01 AND total_debit > 0)
  )
);

-- ============================================================
-- TABLE 7: journal_lines
-- ============================================================
CREATE TABLE IF NOT EXISTS journal_lines (
  id               TEXT NOT NULL PRIMARY KEY,
  company_id       TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  journal_entry_id TEXT NOT NULL REFERENCES journal_entries(id) ON DELETE CASCADE,
  account_id       TEXT NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
  description      TEXT,
  debit            REAL NOT NULL DEFAULT 0 CHECK (debit >= 0),
  credit           REAL NOT NULL DEFAULT 0 CHECK (credit >= 0),
  entity_type      TEXT,
  entity_id        TEXT,
  created_at       TEXT NOT NULL DEFAULT (datetime('now')),
  CONSTRAINT jl_one_side CHECK (NOT (debit > 0 AND credit > 0))
);

-- ============================================================
-- TABLE 8: suppliers
-- ============================================================
CREATE TABLE IF NOT EXISTS suppliers (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  name            TEXT NOT NULL,
  code            TEXT,
  phone           TEXT,
  email           TEXT,
  address         TEXT,
  gst_number      TEXT,
  industry        TEXT NOT NULL DEFAULT 'shared'
                    CHECK (industry IN ('dairy', 'poultry', 'paper', 'shared')),
  category        TEXT,
  account_id      TEXT REFERENCES accounts(id) ON DELETE SET NULL,
  opening_balance REAL NOT NULL DEFAULT 0,
  is_active       INTEGER NOT NULL DEFAULT 1,
  notes           TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at      TEXT
);

-- ============================================================
-- TABLE 9: customers
-- ============================================================
CREATE TABLE IF NOT EXISTS customers (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  name            TEXT NOT NULL,
  code            TEXT,
  phone           TEXT,
  email           TEXT,
  address         TEXT,
  gst_number      TEXT,
  industry        TEXT NOT NULL DEFAULT 'shared'
                    CHECK (industry IN ('dairy', 'poultry', 'paper', 'shared')),
  category        TEXT,
  account_id      TEXT REFERENCES accounts(id) ON DELETE SET NULL,
  opening_balance REAL NOT NULL DEFAULT 0,
  is_active       INTEGER NOT NULL DEFAULT 1,
  notes           TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at      TEXT
);

-- ============================================================
-- TABLE 10: bills
-- ============================================================
CREATE TABLE IF NOT EXISTS bills (
  id               TEXT NOT NULL PRIMARY KEY,
  company_id       TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  bill_number      TEXT NOT NULL,
  supplier_id      TEXT NOT NULL REFERENCES suppliers(id) ON DELETE RESTRICT,
  industry         TEXT NOT NULL
                     CHECK (industry IN ('dairy', 'poultry', 'paper', 'shared')),
  entity_type      TEXT,
  entity_id        TEXT,
  bill_date        TEXT NOT NULL,
  due_date         TEXT,
  subtotal         REAL NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  tax_amount       REAL NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  total_amount     REAL NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  paid_amount      REAL NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  status           TEXT NOT NULL DEFAULT 'draft'
                     CHECK (status IN ('draft', 'pending', 'approved', 'paid', 'partial', 'overdue', 'cancelled')),
  description      TEXT,
  attachment_url   TEXT,
  journal_entry_id TEXT REFERENCES journal_entries(id) ON DELETE RESTRICT,
  created_by       TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at       TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at       TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(company_id, bill_number),
  CONSTRAINT bill_paid_lte_total CHECK (paid_amount <= total_amount)
);

-- ============================================================
-- TABLE 11: invoices
-- ============================================================
CREATE TABLE IF NOT EXISTS invoices (
  id               TEXT NOT NULL PRIMARY KEY,
  company_id       TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  invoice_number   TEXT NOT NULL,
  customer_id      TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  industry         TEXT NOT NULL
                     CHECK (industry IN ('dairy', 'poultry', 'paper', 'shared')),
  entity_type      TEXT,
  entity_id        TEXT,
  invoice_date     TEXT NOT NULL,
  due_date         TEXT,
  subtotal         REAL NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  tax_amount       REAL NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  total_amount     REAL NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  paid_amount      REAL NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  status           TEXT NOT NULL DEFAULT 'draft'
                     CHECK (status IN ('draft', 'pending', 'approved', 'paid', 'partial', 'overdue', 'cancelled')),
  description      TEXT,
  attachment_url   TEXT,
  journal_entry_id TEXT REFERENCES journal_entries(id) ON DELETE RESTRICT,
  created_by       TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at       TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at       TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(company_id, invoice_number),
  CONSTRAINT inv_paid_lte_total CHECK (paid_amount <= total_amount)
);

-- ============================================================
-- TABLE 12: invoice_lines
-- ============================================================
CREATE TABLE IF NOT EXISTS invoice_lines (
  id          TEXT NOT NULL PRIMARY KEY,
  company_id  TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  invoice_id  TEXT REFERENCES invoices(id) ON DELETE CASCADE,
  bill_id     TEXT REFERENCES bills(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  quantity    REAL NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit        TEXT,
  unit_price  REAL NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  tax_rate    REAL NOT NULL DEFAULT 0 CHECK (tax_rate >= 0),
  tax_amount  REAL NOT NULL DEFAULT 0,
  line_total  REAL NOT NULL DEFAULT 0,
  account_id  TEXT REFERENCES accounts(id) ON DELETE SET NULL,
  CONSTRAINT il_one_parent CHECK (
    (invoice_id IS NOT NULL AND bill_id IS NULL) OR
    (invoice_id IS NULL AND bill_id IS NOT NULL)
  )
);

-- ============================================================
-- TABLE 13: bank_accounts
-- ============================================================
CREATE TABLE IF NOT EXISTS bank_accounts (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  account_id      TEXT NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
  name            TEXT NOT NULL,
  account_number  TEXT,
  bank_name       TEXT,
  branch          TEXT,
  ifsc_code       TEXT,
  account_type    TEXT NOT NULL DEFAULT 'current',
  opening_balance REAL NOT NULL DEFAULT 0,
  current_balance REAL NOT NULL DEFAULT 0,
  is_active       INTEGER NOT NULL DEFAULT 1,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE 14: payments
-- ============================================================
CREATE TABLE IF NOT EXISTS payments (
  id               TEXT NOT NULL PRIMARY KEY,
  company_id       TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  payment_number   TEXT NOT NULL,
  payment_type     TEXT NOT NULL CHECK (payment_type IN ('outgoing', 'incoming')),
  industry         TEXT NOT NULL DEFAULT 'shared'
                     CHECK (industry IN ('dairy', 'poultry', 'paper', 'shared')),
  payee_type       TEXT,
  payee_id         TEXT,
  bank_account_id  TEXT REFERENCES bank_accounts(id) ON DELETE RESTRICT,
  payment_method   TEXT,
  amount           REAL NOT NULL CHECK (amount > 0),
  payment_date     TEXT,
  reference        TEXT,
  description      TEXT,
  status           TEXT NOT NULL DEFAULT 'pending_approval'
                     CHECK (status IN ('pending_approval', 'approved', 'rejected', 'paid', 'cancelled')),
  idempotency_key  TEXT UNIQUE,
  journal_entry_id TEXT REFERENCES journal_entries(id) ON DELETE RESTRICT,
  initiated_by     TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at       TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at       TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(company_id, payment_number)
);

-- ============================================================
-- TABLE 15: payment_allocations
-- ============================================================
CREATE TABLE IF NOT EXISTS payment_allocations (
  id         TEXT NOT NULL PRIMARY KEY,
  company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  payment_id TEXT NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
  bill_id    TEXT REFERENCES bills(id) ON DELETE RESTRICT,
  invoice_id TEXT REFERENCES invoices(id) ON DELETE RESTRICT,
  amount     REAL NOT NULL CHECK (amount > 0),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  CONSTRAINT pa_one_target CHECK (
    (bill_id IS NOT NULL AND invoice_id IS NULL) OR
    (bill_id IS NULL AND invoice_id IS NOT NULL)
  )
);

-- ============================================================
-- TABLE 16: approval_requests
-- ============================================================
CREATE TABLE IF NOT EXISTS approval_requests (
  id                 TEXT NOT NULL PRIMARY KEY,
  company_id         TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  payment_id         TEXT NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
  status             TEXT NOT NULL DEFAULT 'pending'
                       CHECK (status IN ('pending', 'fully_approved', 'rejected')),
  required_approvals INTEGER NOT NULL DEFAULT 2,
  current_approvals  INTEGER NOT NULL DEFAULT 0,
  created_at         TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at         TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE 17: approval_votes
-- ============================================================
CREATE TABLE IF NOT EXISTS approval_votes (
  id                  TEXT NOT NULL PRIMARY KEY,
  company_id          TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  approval_request_id TEXT NOT NULL REFERENCES approval_requests(id) ON DELETE CASCADE,
  partner_id          TEXT NOT NULL REFERENCES partners(id) ON DELETE RESTRICT,
  vote                TEXT NOT NULL CHECK (vote IN ('approved', 'rejected')),
  comment             TEXT,
  voted_at            TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(approval_request_id, partner_id)
);

-- ============================================================
-- TABLE 18: cows
-- ============================================================
CREATE TABLE IF NOT EXISTS cows (
  id             TEXT NOT NULL PRIMARY KEY,
  company_id     TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  cow_id         TEXT NOT NULL,
  ear_tag        TEXT,
  name           TEXT,
  breed          TEXT,
  birth_date     TEXT,
  purchase_date  TEXT,
  purchase_price REAL,
  seller_id      TEXT REFERENCES suppliers(id) ON DELETE SET NULL,
  shed           TEXT,
  section        TEXT,
  lactation_no   INTEGER NOT NULL DEFAULT 0 CHECK (lactation_no >= 0),
  status         TEXT NOT NULL DEFAULT 'active'
                   CHECK (status IN ('active', 'dry', 'pregnant', 'sold', 'dead')),
  photo_url      TEXT,
  notes          TEXT,
  created_at     TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at     TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at     TEXT,
  UNIQUE(company_id, cow_id)
);

-- ============================================================
-- TABLE 19: milk_records
-- ============================================================
CREATE TABLE IF NOT EXISTS milk_records (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  cow_id          TEXT NOT NULL REFERENCES cows(id) ON DELETE RESTRICT,
  collection_date TEXT NOT NULL,
  morning_qty     REAL NOT NULL DEFAULT 0 CHECK (morning_qty >= 0),
  evening_qty     REAL NOT NULL DEFAULT 0 CHECK (evening_qty >= 0),
  rejected_qty    REAL NOT NULL DEFAULT 0 CHECK (rejected_qty >= 0),
  fat_percent     REAL,
  snf_percent     REAL,
  recorded_by     TEXT REFERENCES users(id) ON DELETE SET NULL,
  verified_by     TEXT REFERENCES users(id) ON DELETE SET NULL,
  notes           TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(company_id, cow_id, collection_date)
);

-- ============================================================
-- TABLE 20: cow_health_records
-- ============================================================
CREATE TABLE IF NOT EXISTS cow_health_records (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  cow_id          TEXT NOT NULL REFERENCES cows(id) ON DELETE RESTRICT,
  record_type     TEXT NOT NULL
                    CHECK (record_type IN ('examination', 'vaccination', 'treatment', 'surgery', 'deworming')),
  record_date     TEXT NOT NULL,
  symptoms        TEXT,
  diagnosis       TEXT,
  treatment       TEXT,
  medicines       TEXT NOT NULL DEFAULT '[]',
  dosage          TEXT,
  vet_name        TEXT,
  vet_contact     TEXT,
  next_visit_date TEXT,
  cost            REAL NOT NULL DEFAULT 0 CHECK (cost >= 0),
  bill_id         TEXT REFERENCES bills(id) ON DELETE SET NULL,
  notes           TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE 21: cow_breeding_records
-- ============================================================
CREATE TABLE IF NOT EXISTS cow_breeding_records (
  id                  TEXT NOT NULL PRIMARY KEY,
  company_id          TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  cow_id              TEXT NOT NULL REFERENCES cows(id) ON DELETE RESTRICT,
  event_type          TEXT NOT NULL
                        CHECK (event_type IN ('heat', 'insemination', 'pregnancy_check', 'calving', 'abortion')),
  event_date          TEXT NOT NULL,
  bull_name           TEXT,
  semen_type          TEXT,
  pregnancy_confirmed INTEGER,
  expected_calving    TEXT,
  actual_calving      TEXT,
  calf_id             TEXT REFERENCES cows(id) ON DELETE SET NULL,
  outcome             TEXT,
  notes               TEXT,
  created_at          TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE 22: poultry_batches
-- ============================================================
CREATE TABLE IF NOT EXISTS poultry_batches (
  id                 TEXT NOT NULL PRIMARY KEY,
  company_id         TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  batch_id           TEXT NOT NULL,
  batch_name         TEXT NOT NULL,
  breed              TEXT,
  bird_type          TEXT CHECK (bird_type IN ('broiler', 'layer', 'breeder', 'other')),
  supplier_id        TEXT REFERENCES suppliers(id) ON DELETE SET NULL,
  arrival_date       TEXT NOT NULL,
  initial_quantity   INTEGER NOT NULL CHECK (initial_quantity > 0),
  purchase_rate      REAL,
  house_location     TEXT,
  expected_cycle_days INTEGER,
  status             TEXT NOT NULL DEFAULT 'active'
                       CHECK (status IN ('active', 'closed', 'sold')),
  notes              TEXT,
  created_at         TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at         TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at         TEXT,
  UNIQUE(company_id, batch_id)
);

-- ============================================================
-- TABLE 23: poultry_bird_counts
-- ============================================================
CREATE TABLE IF NOT EXISTS poultry_bird_counts (
  id                TEXT NOT NULL PRIMARY KEY,
  company_id        TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  batch_id          TEXT NOT NULL REFERENCES poultry_batches(id) ON DELETE RESTRICT,
  record_date       TEXT NOT NULL,
  opening_count     INTEGER NOT NULL CHECK (opening_count >= 0),
  birds_received    INTEGER NOT NULL DEFAULT 0 CHECK (birds_received >= 0),
  mortality         INTEGER NOT NULL DEFAULT 0 CHECK (mortality >= 0),
  mortality_reason  TEXT,
  birds_sold        INTEGER NOT NULL DEFAULT 0 CHECK (birds_sold >= 0),
  birds_transferred INTEGER NOT NULL DEFAULT 0 CHECK (birds_transferred >= 0),
  recorded_by       TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at        TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(company_id, batch_id, record_date)
);

-- ============================================================
-- TABLE 24: egg_collections
-- ============================================================
CREATE TABLE IF NOT EXISTS egg_collections (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  batch_id        TEXT NOT NULL REFERENCES poultry_batches(id) ON DELETE RESTRICT,
  collection_date TEXT NOT NULL,
  morning_count   INTEGER NOT NULL DEFAULT 0 CHECK (morning_count >= 0),
  evening_count   INTEGER NOT NULL DEFAULT 0 CHECK (evening_count >= 0),
  damaged_eggs    INTEGER NOT NULL DEFAULT 0 CHECK (damaged_eggs >= 0),
  rejected_eggs   INTEGER NOT NULL DEFAULT 0 CHECK (rejected_eggs >= 0),
  dispatched_eggs INTEGER NOT NULL DEFAULT 0 CHECK (dispatched_eggs >= 0),
  customer_id     TEXT REFERENCES customers(id) ON DELETE SET NULL,
  recorded_by     TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(company_id, batch_id, collection_date)
);

-- ============================================================
-- TABLE 25: poultry_feed_records  (bonus — referenced in poultry routes)
-- ============================================================
CREATE TABLE IF NOT EXISTS poultry_feed_records (
  id          TEXT NOT NULL PRIMARY KEY,
  company_id  TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  batch_id    TEXT NOT NULL REFERENCES poultry_batches(id) ON DELETE RESTRICT,
  feed_date   TEXT NOT NULL,
  feed_type   TEXT NOT NULL,
  quantity_kg REAL NOT NULL CHECK (quantity_kg > 0),
  unit_cost   REAL,
  supplier_id TEXT REFERENCES suppliers(id) ON DELETE SET NULL,
  recorded_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  notes       TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE 26: paper_machines
-- ============================================================
CREATE TABLE IF NOT EXISTS paper_machines (
  id                TEXT NOT NULL PRIMARY KEY,
  company_id        TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  machine_id        TEXT NOT NULL,
  machine_name      TEXT NOT NULL,
  manufacturer      TEXT,
  model             TEXT,
  serial_number     TEXT,
  purchase_value    REAL,
  installation_date TEXT,
  location          TEXT,
  department        TEXT,
  operator_name     TEXT,
  status            TEXT NOT NULL DEFAULT 'active'
                      CHECK (status IN ('active', 'idle', 'maintenance', 'breakdown')),
  notes             TEXT,
  created_at        TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at        TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at        TEXT,
  UNIQUE(company_id, machine_id)
);

-- ============================================================
-- TABLE 27: paper_production
-- ============================================================
CREATE TABLE IF NOT EXISTS paper_production (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  machine_id      TEXT NOT NULL REFERENCES paper_machines(id) ON DELETE RESTRICT,
  production_date TEXT NOT NULL,
  shift           TEXT CHECK (shift IN ('morning', 'evening', 'night', 'full_day')),
  target_output   REAL,
  actual_output   REAL,
  unit            TEXT NOT NULL DEFAULT 'kg',
  wastage         REAL NOT NULL DEFAULT 0 CHECK (wastage >= 0),
  quality_result  TEXT,
  production_cost REAL,
  recorded_by     TEXT REFERENCES users(id) ON DELETE SET NULL,
  notes           TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE 28: machine_maintenance
-- ============================================================
CREATE TABLE IF NOT EXISTS machine_maintenance (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  machine_id      TEXT NOT NULL REFERENCES paper_machines(id) ON DELETE RESTRICT,
  event_type      TEXT NOT NULL
                    CHECK (event_type IN ('breakdown', 'scheduled', 'repair', 'inspection')),
  start_time      TEXT NOT NULL,
  end_time        TEXT,
  reason          TEXT,
  technician_name TEXT,
  repair_details  TEXT,
  cost            REAL NOT NULL DEFAULT 0 CHECK (cost >= 0),
  bill_id         TEXT REFERENCES bills(id) ON DELETE SET NULL,
  status          TEXT NOT NULL DEFAULT 'open'
                    CHECK (status IN ('open', 'in_progress', 'resolved')),
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE 29: inventory_items
-- ============================================================
CREATE TABLE IF NOT EXISTS inventory_items (
  id               TEXT NOT NULL PRIMARY KEY,
  company_id       TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  item_code        TEXT,
  item_name        TEXT NOT NULL,
  category         TEXT NOT NULL,
  industry         TEXT NOT NULL
                     CHECK (industry IN ('dairy', 'poultry', 'paper', 'shared')),
  unit             TEXT NOT NULL,
  min_stock        REAL NOT NULL DEFAULT 0 CHECK (min_stock >= 0),
  reorder_level    REAL NOT NULL DEFAULT 0 CHECK (reorder_level >= 0),
  storage_location TEXT,
  supplier_id      TEXT REFERENCES suppliers(id) ON DELETE SET NULL,
  account_id       TEXT REFERENCES accounts(id) ON DELETE SET NULL,
  description      TEXT,
  is_active        INTEGER NOT NULL DEFAULT 1,
  created_at       TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE 30: inventory_transactions
-- ============================================================
CREATE TABLE IF NOT EXISTS inventory_transactions (
  id               TEXT NOT NULL PRIMARY KEY,
  company_id       TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  item_id          TEXT NOT NULL REFERENCES inventory_items(id) ON DELETE RESTRICT,
  transaction_type TEXT NOT NULL
                     CHECK (transaction_type IN (
                       'opening', 'purchase', 'consumption', 'adjustment',
                       'transfer', 'waste', 'return'
                     )),
  transaction_date TEXT NOT NULL,
  quantity         REAL NOT NULL,
  unit_cost        REAL,
  total_cost       REAL,
  entity_type      TEXT,
  entity_id        TEXT,
  reference_type   TEXT,
  reference_id     TEXT,
  notes            TEXT,
  created_by       TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at       TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE 31: tasks
-- ============================================================
CREATE TABLE IF NOT EXISTS tasks (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  title           TEXT NOT NULL,
  description     TEXT,
  industry        TEXT NOT NULL DEFAULT 'shared'
                    CHECK (industry IN ('dairy', 'poultry', 'paper', 'shared')),
  entity_type     TEXT,
  entity_id       TEXT,
  task_type       TEXT NOT NULL DEFAULT 'one_time'
                    CHECK (task_type IN ('one_time', 'daily', 'weekly', 'monthly', 'custom')),
  priority        TEXT NOT NULL DEFAULT 'medium'
                    CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  status          TEXT NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending', 'in_progress', 'completed', 'rejected', 'overdue')),
  assigned_to     TEXT,
  start_time      TEXT,
  due_time        TEXT,
  completed_at    TEXT,
  verified_by     TEXT REFERENCES users(id) ON DELETE SET NULL,
  photo_url       TEXT,
  notes           TEXT,
  recurrence_rule TEXT,
  parent_task_id  TEXT REFERENCES tasks(id) ON DELETE SET NULL,
  created_by      TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE 32: notifications
-- ============================================================
CREATE TABLE IF NOT EXISTS notifications (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  partner_id      TEXT REFERENCES partners(id) ON DELETE CASCADE,
  title           TEXT NOT NULL,
  body            TEXT NOT NULL,
  type            TEXT NOT NULL,
  reference_type  TEXT,
  reference_id    TEXT,
  industry        TEXT CHECK (industry IN ('dairy', 'poultry', 'paper', 'shared')),
  is_read         INTEGER NOT NULL DEFAULT 0,
  read_at         TEXT,
  delivered_push  INTEGER NOT NULL DEFAULT 0,
  delivered_email INTEGER NOT NULL DEFAULT 0,
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE 33: documents
-- ============================================================
CREATE TABLE IF NOT EXISTS documents (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  document_type   TEXT NOT NULL,
  document_number TEXT,
  document_date   TEXT,
  due_date        TEXT,
  industry        TEXT CHECK (industry IN ('dairy', 'poultry', 'paper', 'shared')),
  entity_type     TEXT,
  entity_id       TEXT,
  storage_path    TEXT NOT NULL,
  file_name       TEXT NOT NULL,
  file_size       INTEGER,
  mime_type       TEXT,
  amount          REAL,
  description     TEXT,
  uploaded_by     TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE 34: entity_links
-- ============================================================
CREATE TABLE IF NOT EXISTS entity_links (
  id          TEXT NOT NULL PRIMARY KEY,
  company_id  TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  source_type TEXT NOT NULL,
  source_id   TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id   TEXT NOT NULL,
  link_type   TEXT NOT NULL DEFAULT 'related',
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(company_id, source_type, source_id, target_type, target_id)
);

-- ============================================================
-- INDEXES — foreign keys + frequently queried columns
-- ============================================================

-- partners
CREATE INDEX IF NOT EXISTS idx_partners_company    ON partners(company_id);
CREATE INDEX IF NOT EXISTS idx_partners_user       ON partners(user_id);
CREATE INDEX IF NOT EXISTS idx_partners_status     ON partners(status);

-- audit_logs
CREATE INDEX IF NOT EXISTS idx_audit_company       ON audit_logs(company_id);
CREATE INDEX IF NOT EXISTS idx_audit_table_record  ON audit_logs(table_name, record_id);
CREATE INDEX IF NOT EXISTS idx_audit_created       ON audit_logs(created_at);

-- accounts
CREATE INDEX IF NOT EXISTS idx_accounts_company    ON accounts(company_id);
CREATE INDEX IF NOT EXISTS idx_accounts_type       ON accounts(account_type);
CREATE INDEX IF NOT EXISTS idx_accounts_industry   ON accounts(industry);
CREATE INDEX IF NOT EXISTS idx_accounts_parent     ON accounts(parent_id);

-- journal_entries
CREATE INDEX IF NOT EXISTS idx_je_company          ON journal_entries(company_id);
CREATE INDEX IF NOT EXISTS idx_je_status           ON journal_entries(status);
CREATE INDEX IF NOT EXISTS idx_je_industry         ON journal_entries(industry);
CREATE INDEX IF NOT EXISTS idx_je_entry_date       ON journal_entries(entry_date);
CREATE INDEX IF NOT EXISTS idx_je_created_at       ON journal_entries(created_at);

-- journal_lines
CREATE INDEX IF NOT EXISTS idx_jl_company          ON journal_lines(company_id);
CREATE INDEX IF NOT EXISTS idx_jl_entry            ON journal_lines(journal_entry_id);
CREATE INDEX IF NOT EXISTS idx_jl_account          ON journal_lines(account_id);

-- suppliers / customers
CREATE INDEX IF NOT EXISTS idx_suppliers_company   ON suppliers(company_id);
CREATE INDEX IF NOT EXISTS idx_suppliers_industry  ON suppliers(industry);
CREATE INDEX IF NOT EXISTS idx_customers_company   ON customers(company_id);
CREATE INDEX IF NOT EXISTS idx_customers_industry  ON customers(industry);

-- bills
CREATE INDEX IF NOT EXISTS idx_bills_company       ON bills(company_id);
CREATE INDEX IF NOT EXISTS idx_bills_supplier      ON bills(supplier_id);
CREATE INDEX IF NOT EXISTS idx_bills_status        ON bills(status);
CREATE INDEX IF NOT EXISTS idx_bills_industry      ON bills(industry);
CREATE INDEX IF NOT EXISTS idx_bills_date          ON bills(bill_date);

-- invoices
CREATE INDEX IF NOT EXISTS idx_invoices_company    ON invoices(company_id);
CREATE INDEX IF NOT EXISTS idx_invoices_customer   ON invoices(customer_id);
CREATE INDEX IF NOT EXISTS idx_invoices_status     ON invoices(status);
CREATE INDEX IF NOT EXISTS idx_invoices_industry   ON invoices(industry);
CREATE INDEX IF NOT EXISTS idx_invoices_date       ON invoices(invoice_date);

-- payments
CREATE INDEX IF NOT EXISTS idx_payments_company    ON payments(company_id);
CREATE INDEX IF NOT EXISTS idx_payments_status     ON payments(status);
CREATE INDEX IF NOT EXISTS idx_payments_type       ON payments(payment_type);
CREATE INDEX IF NOT EXISTS idx_payments_created    ON payments(created_at);

-- approval_requests
CREATE INDEX IF NOT EXISTS idx_approval_company    ON approval_requests(company_id);
CREATE INDEX IF NOT EXISTS idx_approval_payment    ON approval_requests(payment_id);
CREATE INDEX IF NOT EXISTS idx_approval_status     ON approval_requests(status);

-- cows
CREATE INDEX IF NOT EXISTS idx_cows_company        ON cows(company_id);
CREATE INDEX IF NOT EXISTS idx_cows_status         ON cows(status);
CREATE INDEX IF NOT EXISTS idx_cows_shed           ON cows(shed);
CREATE INDEX IF NOT EXISTS idx_cows_deleted        ON cows(deleted_at);

-- milk_records
CREATE INDEX IF NOT EXISTS idx_milk_company        ON milk_records(company_id);
CREATE INDEX IF NOT EXISTS idx_milk_cow            ON milk_records(cow_id);
CREATE INDEX IF NOT EXISTS idx_milk_date           ON milk_records(collection_date);

-- cow_health_records
CREATE INDEX IF NOT EXISTS idx_cow_health_company  ON cow_health_records(company_id);
CREATE INDEX IF NOT EXISTS idx_cow_health_cow      ON cow_health_records(cow_id);

-- cow_breeding_records
CREATE INDEX IF NOT EXISTS idx_cow_breeding_company ON cow_breeding_records(company_id);
CREATE INDEX IF NOT EXISTS idx_cow_breeding_cow     ON cow_breeding_records(cow_id);

-- poultry_batches
CREATE INDEX IF NOT EXISTS idx_pb_company          ON poultry_batches(company_id);
CREATE INDEX IF NOT EXISTS idx_pb_status           ON poultry_batches(status);

-- poultry_bird_counts
CREATE INDEX IF NOT EXISTS idx_pbc_company         ON poultry_bird_counts(company_id);
CREATE INDEX IF NOT EXISTS idx_pbc_batch           ON poultry_bird_counts(batch_id);
CREATE INDEX IF NOT EXISTS idx_pbc_date            ON poultry_bird_counts(record_date);

-- egg_collections
CREATE INDEX IF NOT EXISTS idx_eggs_company        ON egg_collections(company_id);
CREATE INDEX IF NOT EXISTS idx_eggs_batch          ON egg_collections(batch_id);
CREATE INDEX IF NOT EXISTS idx_eggs_date           ON egg_collections(collection_date);

-- paper_machines
CREATE INDEX IF NOT EXISTS idx_pm_company          ON paper_machines(company_id);
CREATE INDEX IF NOT EXISTS idx_pm_status           ON paper_machines(status);

-- paper_production
CREATE INDEX IF NOT EXISTS idx_pp_company          ON paper_production(company_id);
CREATE INDEX IF NOT EXISTS idx_pp_machine          ON paper_production(machine_id);
CREATE INDEX IF NOT EXISTS idx_pp_date             ON paper_production(production_date);

-- machine_maintenance
CREATE INDEX IF NOT EXISTS idx_mm_company          ON machine_maintenance(company_id);
CREATE INDEX IF NOT EXISTS idx_mm_machine          ON machine_maintenance(machine_id);
CREATE INDEX IF NOT EXISTS idx_mm_status           ON machine_maintenance(status);

-- inventory_items
CREATE INDEX IF NOT EXISTS idx_ii_company          ON inventory_items(company_id);
CREATE INDEX IF NOT EXISTS idx_ii_industry         ON inventory_items(industry);
CREATE INDEX IF NOT EXISTS idx_ii_category         ON inventory_items(category);

-- inventory_transactions
CREATE INDEX IF NOT EXISTS idx_it_company          ON inventory_transactions(company_id);
CREATE INDEX IF NOT EXISTS idx_it_item             ON inventory_transactions(item_id);
CREATE INDEX IF NOT EXISTS idx_it_date             ON inventory_transactions(transaction_date);
CREATE INDEX IF NOT EXISTS idx_it_type             ON inventory_transactions(transaction_type);

-- tasks
CREATE INDEX IF NOT EXISTS idx_tasks_company       ON tasks(company_id);
CREATE INDEX IF NOT EXISTS idx_tasks_status        ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_priority      ON tasks(priority);
CREATE INDEX IF NOT EXISTS idx_tasks_industry      ON tasks(industry);
CREATE INDEX IF NOT EXISTS idx_tasks_due_time      ON tasks(due_time);
CREATE INDEX IF NOT EXISTS idx_tasks_assigned      ON tasks(assigned_to);

-- notifications
CREATE INDEX IF NOT EXISTS idx_notif_company       ON notifications(company_id);
CREATE INDEX IF NOT EXISTS idx_notif_partner       ON notifications(partner_id);
CREATE INDEX IF NOT EXISTS idx_notif_read          ON notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_notif_created       ON notifications(created_at);

-- documents
CREATE INDEX IF NOT EXISTS idx_docs_company        ON documents(company_id);
CREATE INDEX IF NOT EXISTS idx_docs_entity         ON documents(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_docs_type           ON documents(document_type);
CREATE INDEX IF NOT EXISTS idx_docs_industry       ON documents(industry);

-- entity_links
CREATE INDEX IF NOT EXISTS idx_links_company       ON entity_links(company_id);
CREATE INDEX IF NOT EXISTS idx_links_source        ON entity_links(source_type, source_id);
CREATE INDEX IF NOT EXISTS idx_links_target        ON entity_links(target_type, target_id);
