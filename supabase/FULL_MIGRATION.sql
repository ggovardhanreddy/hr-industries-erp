-- ============================================================
-- HR Industries ERP – Initial Schema
-- Migration 001: Core Tables
-- ============================================================

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- ENUMS
-- ============================================================

CREATE TYPE industry_type AS ENUM ('dairy', 'poultry', 'paper', 'shared');
CREATE TYPE account_type AS ENUM ('asset', 'liability', 'equity', 'revenue', 'expense');
CREATE TYPE bill_status AS ENUM ('draft', 'pending', 'approved', 'paid', 'partial', 'overdue', 'cancelled');
CREATE TYPE payment_status AS ENUM ('pending_approval', 'approved', 'rejected', 'paid', 'cancelled');
CREATE TYPE journal_status AS ENUM ('draft', 'posted', 'reversed');
CREATE TYPE task_priority AS ENUM ('low', 'medium', 'high', 'urgent');
CREATE TYPE task_status AS ENUM ('pending', 'in_progress', 'completed', 'rejected', 'overdue');
CREATE TYPE partner_role AS ENUM ('owner', 'partner');
CREATE TYPE partner_status AS ENUM ('invited', 'active', 'suspended');

-- ============================================================
-- GROUP 1: COMPANY & PARTNERS
-- ============================================================

CREATE TABLE companies (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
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
  financial_year_start INT NOT NULL DEFAULT 4,
  currency             TEXT NOT NULL DEFAULT 'INR',
  timezone             TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  settings             JSONB NOT NULL DEFAULT '{}',
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE partners (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  user_id         UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  name            TEXT NOT NULL,
  email           TEXT NOT NULL,
  phone           TEXT,
  role            partner_role NOT NULL DEFAULT 'partner',
  capital_share   NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (capital_share >= 0 AND capital_share <= 100),
  permissions     JSONB NOT NULL DEFAULT '[]',
  status          partner_status NOT NULL DEFAULT 'invited',
  invited_at      TIMESTAMPTZ,
  joined_at       TIMESTAMPTZ,
  avatar_url      TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(company_id, email)
);

-- Audit log (append-only)
CREATE TABLE audit_logs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  user_id         UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  partner_name    TEXT,
  table_name      TEXT NOT NULL,
  record_id       UUID NOT NULL,
  action          TEXT NOT NULL CHECK (action IN ('INSERT', 'UPDATE', 'DELETE', 'POST', 'APPROVE', 'REJECT')),
  old_data        JSONB,
  new_data        JSONB,
  diff            JSONB,
  ip_address      INET,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- GROUP 2: CHART OF ACCOUNTS & ACCOUNTING ENGINE
-- ============================================================

CREATE TABLE accounts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  code            TEXT NOT NULL,
  name            TEXT NOT NULL,
  account_type    account_type NOT NULL,
  parent_id       UUID REFERENCES accounts(id) ON DELETE RESTRICT,
  industry        industry_type NOT NULL DEFAULT 'shared',
  is_bank         BOOLEAN NOT NULL DEFAULT FALSE,
  is_cash         BOOLEAN NOT NULL DEFAULT FALSE,
  is_receivable   BOOLEAN NOT NULL DEFAULT FALSE,
  is_payable      BOOLEAN NOT NULL DEFAULT FALSE,
  currency        TEXT NOT NULL DEFAULT 'INR',
  description     TEXT,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(company_id, code)
);

CREATE TABLE journal_entries (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  entry_number    TEXT NOT NULL,
  entry_date      DATE NOT NULL,
  description     TEXT NOT NULL,
  industry        industry_type NOT NULL DEFAULT 'shared',
  reference_type  TEXT,
  reference_id    UUID,
  status          journal_status NOT NULL DEFAULT 'draft',
  reversed_by     UUID REFERENCES journal_entries(id) ON DELETE RESTRICT,
  total_debit     NUMERIC(15,2) NOT NULL DEFAULT 0,
  total_credit    NUMERIC(15,2) NOT NULL DEFAULT 0,
  posted_at       TIMESTAMPTZ,
  posted_by       UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_by      UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(company_id, entry_number),
  CONSTRAINT je_balanced CHECK (
    status != 'posted' OR (total_debit = total_credit AND total_debit > 0)
  )
);

CREATE TABLE journal_lines (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id       UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  journal_entry_id UUID NOT NULL REFERENCES journal_entries(id) ON DELETE CASCADE,
  account_id       UUID NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
  description      TEXT,
  debit            NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (debit >= 0),
  credit           NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (credit >= 0),
  entity_type      TEXT,
  entity_id        UUID,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT jl_one_side CHECK (
    NOT (debit > 0 AND credit > 0)
  )
);

-- ============================================================
-- GROUP 3: SUPPLIERS & CUSTOMERS
-- ============================================================

CREATE TABLE suppliers (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  name            TEXT NOT NULL,
  code            TEXT,
  phone           TEXT,
  email           TEXT,
  address         TEXT,
  gst_number      TEXT,
  industry        industry_type NOT NULL DEFAULT 'shared',
  category        TEXT,
  account_id      UUID REFERENCES accounts(id) ON DELETE SET NULL,
  opening_balance NUMERIC(15,2) NOT NULL DEFAULT 0,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at      TIMESTAMPTZ
);

CREATE TABLE customers (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  name            TEXT NOT NULL,
  code            TEXT,
  phone           TEXT,
  email           TEXT,
  address         TEXT,
  gst_number      TEXT,
  industry        industry_type NOT NULL DEFAULT 'shared',
  category        TEXT,
  account_id      UUID REFERENCES accounts(id) ON DELETE SET NULL,
  opening_balance NUMERIC(15,2) NOT NULL DEFAULT 0,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at      TIMESTAMPTZ
);

-- ============================================================
-- GROUP 4: BILLS & INVOICES
-- ============================================================

CREATE TABLE bills (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  bill_number     TEXT NOT NULL,
  supplier_id     UUID NOT NULL REFERENCES suppliers(id) ON DELETE RESTRICT,
  industry        industry_type NOT NULL,
  entity_type     TEXT,
  entity_id       UUID,
  bill_date       DATE NOT NULL,
  due_date        DATE,
  subtotal        NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  tax_amount      NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  total_amount    NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  paid_amount     NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  status          bill_status NOT NULL DEFAULT 'draft',
  description     TEXT,
  attachment_url  TEXT,
  journal_entry_id UUID REFERENCES journal_entries(id) ON DELETE RESTRICT,
  created_by      UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(company_id, bill_number),
  CONSTRAINT bill_paid_lte_total CHECK (paid_amount <= total_amount)
);

CREATE TABLE invoices (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  invoice_number  TEXT NOT NULL,
  customer_id     UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  industry        industry_type NOT NULL,
  entity_type     TEXT,
  entity_id       UUID,
  invoice_date    DATE NOT NULL,
  due_date        DATE,
  subtotal        NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  tax_amount      NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  total_amount    NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  paid_amount     NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  status          bill_status NOT NULL DEFAULT 'draft',
  description     TEXT,
  attachment_url  TEXT,
  journal_entry_id UUID REFERENCES journal_entries(id) ON DELETE RESTRICT,
  created_by      UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(company_id, invoice_number),
  CONSTRAINT inv_paid_lte_total CHECK (paid_amount <= total_amount)
);

CREATE TABLE invoice_lines (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  invoice_id      UUID REFERENCES invoices(id) ON DELETE CASCADE,
  bill_id         UUID REFERENCES bills(id) ON DELETE CASCADE,
  description     TEXT NOT NULL,
  quantity        NUMERIC(12,3) NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit            TEXT,
  unit_price      NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  tax_rate        NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (tax_rate >= 0),
  tax_amount      NUMERIC(15,2) NOT NULL DEFAULT 0,
  line_total      NUMERIC(15,2) NOT NULL DEFAULT 0,
  account_id      UUID REFERENCES accounts(id) ON DELETE SET NULL,
  CONSTRAINT il_one_parent CHECK (
    (invoice_id IS NOT NULL AND bill_id IS NULL) OR
    (invoice_id IS NULL AND bill_id IS NOT NULL)
  )
);

-- ============================================================
-- GROUP 5: BANK ACCOUNTS & PAYMENTS
-- ============================================================

CREATE TABLE bank_accounts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  account_id      UUID NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
  name            TEXT NOT NULL,
  account_number  TEXT,
  bank_name       TEXT,
  branch          TEXT,
  ifsc_code       TEXT,
  account_type    TEXT NOT NULL DEFAULT 'current',
  opening_balance NUMERIC(15,2) NOT NULL DEFAULT 0,
  current_balance NUMERIC(15,2) NOT NULL DEFAULT 0,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE payments (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  payment_number  TEXT NOT NULL,
  payment_type    TEXT NOT NULL CHECK (payment_type IN ('outgoing', 'incoming')),
  industry        industry_type NOT NULL DEFAULT 'shared',
  payee_type      TEXT,
  payee_id        UUID,
  bank_account_id UUID REFERENCES bank_accounts(id) ON DELETE RESTRICT,
  payment_method  TEXT,
  amount          NUMERIC(15,2) NOT NULL CHECK (amount > 0),
  payment_date    DATE,
  reference       TEXT,
  description     TEXT,
  status          payment_status NOT NULL DEFAULT 'pending_approval',
  idempotency_key TEXT UNIQUE,
  journal_entry_id UUID REFERENCES journal_entries(id) ON DELETE RESTRICT,
  initiated_by    UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(company_id, payment_number)
);

CREATE TABLE payment_allocations (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  payment_id      UUID NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
  bill_id         UUID REFERENCES bills(id) ON DELETE RESTRICT,
  invoice_id      UUID REFERENCES invoices(id) ON DELETE RESTRICT,
  amount          NUMERIC(15,2) NOT NULL CHECK (amount > 0),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT pa_one_target CHECK (
    (bill_id IS NOT NULL AND invoice_id IS NULL) OR
    (bill_id IS NULL AND invoice_id IS NOT NULL)
  )
);

CREATE TABLE approval_requests (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id         UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  payment_id         UUID NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
  status             TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'fully_approved', 'rejected')),
  required_approvals INT NOT NULL DEFAULT 2,
  current_approvals  INT NOT NULL DEFAULT 0,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE approval_votes (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id           UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  approval_request_id  UUID NOT NULL REFERENCES approval_requests(id) ON DELETE CASCADE,
  partner_id           UUID NOT NULL REFERENCES partners(id) ON DELETE RESTRICT,
  vote                 TEXT NOT NULL CHECK (vote IN ('approved', 'rejected')),
  comment              TEXT,
  voted_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(approval_request_id, partner_id)
);
-- ============================================================
-- HR Industries ERP
-- Migration 002: Industry-Specific Tables
-- ============================================================

-- ============================================================
-- GROUP 6: DAIRY MODULE
-- ============================================================

CREATE TABLE cows (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  cow_id          TEXT NOT NULL,
  ear_tag         TEXT,
  name            TEXT,
  breed           TEXT,
  birth_date      DATE,
  purchase_date   DATE,
  purchase_price  NUMERIC(12,2),
  seller_id       UUID REFERENCES suppliers(id) ON DELETE SET NULL,
  shed            TEXT,
  section         TEXT,
  lactation_no    INT NOT NULL DEFAULT 0 CHECK (lactation_no >= 0),
  status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'dry', 'pregnant', 'sold', 'dead')),
  photo_url       TEXT,
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at      TIMESTAMPTZ,
  UNIQUE(company_id, cow_id)
);

CREATE TABLE milk_records (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  cow_id          UUID NOT NULL REFERENCES cows(id) ON DELETE RESTRICT,
  collection_date DATE NOT NULL,
  morning_qty     NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (morning_qty >= 0),
  evening_qty     NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (evening_qty >= 0),
  rejected_qty    NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (rejected_qty >= 0),
  fat_percent     NUMERIC(4,2),
  snf_percent     NUMERIC(4,2),
  recorded_by     UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  verified_by     UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(company_id, cow_id, collection_date)
);

-- Generated column via function (Supabase supports this in view)
CREATE OR REPLACE VIEW milk_records_view AS
SELECT
  *,
  morning_qty + evening_qty AS total_qty
FROM milk_records;

CREATE TABLE cow_health_records (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  cow_id          UUID NOT NULL REFERENCES cows(id) ON DELETE RESTRICT,
  record_type     TEXT NOT NULL CHECK (record_type IN ('examination', 'vaccination', 'treatment', 'surgery', 'deworming')),
  record_date     DATE NOT NULL,
  symptoms        TEXT,
  diagnosis       TEXT,
  treatment       TEXT,
  medicines       JSONB NOT NULL DEFAULT '[]',
  dosage          TEXT,
  vet_name        TEXT,
  vet_contact     TEXT,
  next_visit_date DATE,
  cost            NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (cost >= 0),
  bill_id         UUID REFERENCES bills(id) ON DELETE SET NULL,
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE cow_breeding_records (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id           UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  cow_id               UUID NOT NULL REFERENCES cows(id) ON DELETE RESTRICT,
  event_type           TEXT NOT NULL CHECK (event_type IN ('heat', 'insemination', 'pregnancy_check', 'calving', 'abortion')),
  event_date           DATE NOT NULL,
  bull_name            TEXT,
  semen_type           TEXT,
  pregnancy_confirmed  BOOLEAN,
  expected_calving     DATE,
  actual_calving       DATE,
  calf_id              UUID REFERENCES cows(id) ON DELETE SET NULL,
  outcome              TEXT,
  notes                TEXT,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- GROUP 7: POULTRY MODULE
-- ============================================================

CREATE TABLE poultry_batches (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id        UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  batch_id          TEXT NOT NULL,
  batch_name        TEXT NOT NULL,
  breed             TEXT,
  bird_type         TEXT CHECK (bird_type IN ('broiler', 'layer', 'breeder', 'other')),
  supplier_id       UUID REFERENCES suppliers(id) ON DELETE SET NULL,
  arrival_date      DATE NOT NULL,
  initial_quantity  INT NOT NULL CHECK (initial_quantity > 0),
  purchase_rate     NUMERIC(10,2),
  house_location    TEXT,
  expected_cycle_days INT,
  status            TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed', 'sold')),
  notes             TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at        TIMESTAMPTZ,
  UNIQUE(company_id, batch_id)
);

CREATE TABLE poultry_bird_counts (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id        UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  batch_id          UUID NOT NULL REFERENCES poultry_batches(id) ON DELETE RESTRICT,
  record_date       DATE NOT NULL,
  opening_count     INT NOT NULL CHECK (opening_count >= 0),
  birds_received    INT NOT NULL DEFAULT 0 CHECK (birds_received >= 0),
  mortality         INT NOT NULL DEFAULT 0 CHECK (mortality >= 0),
  mortality_reason  TEXT,
  birds_sold        INT NOT NULL DEFAULT 0 CHECK (birds_sold >= 0),
  birds_transferred INT NOT NULL DEFAULT 0 CHECK (birds_transferred >= 0),
  recorded_by       UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(company_id, batch_id, record_date)
);

CREATE OR REPLACE VIEW poultry_bird_counts_view AS
SELECT
  *,
  opening_count + birds_received - mortality - birds_sold - birds_transferred AS closing_count
FROM poultry_bird_counts;

CREATE TABLE egg_collections (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  batch_id        UUID NOT NULL REFERENCES poultry_batches(id) ON DELETE RESTRICT,
  collection_date DATE NOT NULL,
  morning_count   INT NOT NULL DEFAULT 0 CHECK (morning_count >= 0),
  evening_count   INT NOT NULL DEFAULT 0 CHECK (evening_count >= 0),
  damaged_eggs    INT NOT NULL DEFAULT 0 CHECK (damaged_eggs >= 0),
  rejected_eggs   INT NOT NULL DEFAULT 0 CHECK (rejected_eggs >= 0),
  dispatched_eggs INT NOT NULL DEFAULT 0 CHECK (dispatched_eggs >= 0),
  customer_id     UUID REFERENCES customers(id) ON DELETE SET NULL,
  recorded_by     UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(company_id, batch_id, collection_date)
);

CREATE OR REPLACE VIEW egg_collections_view AS
SELECT
  *,
  morning_count + evening_count AS total_eggs,
  morning_count + evening_count - damaged_eggs - rejected_eggs AS saleable_eggs
FROM egg_collections;

CREATE TABLE poultry_health_records (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  batch_id        UUID NOT NULL REFERENCES poultry_batches(id) ON DELETE RESTRICT,
  record_type     TEXT NOT NULL,
  record_date     DATE NOT NULL,
  symptoms        TEXT,
  diagnosis       TEXT,
  treatment       TEXT,
  medicines       JSONB NOT NULL DEFAULT '[]',
  vet_name        TEXT,
  next_visit_date DATE,
  affected_count  INT DEFAULT 0,
  cost            NUMERIC(10,2) NOT NULL DEFAULT 0,
  bill_id         UUID REFERENCES bills(id) ON DELETE SET NULL,
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- GROUP 8: PAPER INDUSTRY MODULE
-- ============================================================

CREATE TABLE paper_machines (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id        UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  machine_id        TEXT NOT NULL,
  machine_name      TEXT NOT NULL,
  manufacturer      TEXT,
  model             TEXT,
  serial_number     TEXT,
  purchase_value    NUMERIC(15,2),
  installation_date DATE,
  location          TEXT,
  department        TEXT,
  operator_name     TEXT,
  status            TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'idle', 'maintenance', 'breakdown')),
  notes             TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at        TIMESTAMPTZ,
  UNIQUE(company_id, machine_id)
);

CREATE TABLE paper_production (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  machine_id      UUID NOT NULL REFERENCES paper_machines(id) ON DELETE RESTRICT,
  production_date DATE NOT NULL,
  shift           TEXT CHECK (shift IN ('morning', 'evening', 'night', 'full_day')),
  target_output   NUMERIC(10,3),
  actual_output   NUMERIC(10,3),
  unit            TEXT NOT NULL DEFAULT 'kg',
  wastage         NUMERIC(10,3) NOT NULL DEFAULT 0 CHECK (wastage >= 0),
  quality_result  TEXT,
  production_cost NUMERIC(12,2),
  notes           TEXT,
  recorded_by     UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE machine_maintenance (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  machine_id      UUID NOT NULL REFERENCES paper_machines(id) ON DELETE RESTRICT,
  event_type      TEXT NOT NULL CHECK (event_type IN ('breakdown', 'scheduled', 'repair', 'inspection')),
  start_time      TIMESTAMPTZ NOT NULL,
  end_time        TIMESTAMPTZ,
  reason          TEXT,
  technician_name TEXT,
  repair_details  TEXT,
  cost            NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (cost >= 0),
  bill_id         UUID REFERENCES bills(id) ON DELETE SET NULL,
  status          TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Computed downtime hours view
CREATE OR REPLACE VIEW machine_maintenance_view AS
SELECT
  *,
  CASE
    WHEN end_time IS NOT NULL THEN
      EXTRACT(EPOCH FROM (end_time - start_time)) / 3600
    ELSE
      EXTRACT(EPOCH FROM (NOW() - start_time)) / 3600
  END AS downtime_hours
FROM machine_maintenance;

-- ============================================================
-- GROUP 9: INVENTORY
-- ============================================================

CREATE TABLE inventory_items (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  item_code       TEXT,
  item_name       TEXT NOT NULL,
  category        TEXT NOT NULL,
  industry        industry_type NOT NULL,
  unit            TEXT NOT NULL,
  min_stock       NUMERIC(12,3) NOT NULL DEFAULT 0 CHECK (min_stock >= 0),
  reorder_level   NUMERIC(12,3) NOT NULL DEFAULT 0 CHECK (reorder_level >= 0),
  storage_location TEXT,
  supplier_id     UUID REFERENCES suppliers(id) ON DELETE SET NULL,
  account_id      UUID REFERENCES accounts(id) ON DELETE SET NULL,
  description     TEXT,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE inventory_transactions (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id       UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  item_id          UUID NOT NULL REFERENCES inventory_items(id) ON DELETE RESTRICT,
  transaction_type TEXT NOT NULL CHECK (transaction_type IN (
    'opening', 'purchase', 'consumption', 'adjustment', 'transfer', 'waste', 'return'
  )),
  transaction_date DATE NOT NULL,
  quantity         NUMERIC(12,3) NOT NULL,
  unit_cost        NUMERIC(12,2),
  total_cost       NUMERIC(15,2),
  entity_type      TEXT,
  entity_id        UUID,
  reference_type   TEXT,
  reference_id     UUID,
  notes            TEXT,
  created_by       UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Stock view: current stock per item
CREATE OR REPLACE VIEW inventory_stock AS
SELECT
  ii.id AS item_id,
  ii.company_id,
  ii.item_name,
  ii.category,
  ii.industry,
  ii.unit,
  ii.min_stock,
  ii.reorder_level,
  COALESCE(SUM(it.quantity), 0) AS current_stock
FROM inventory_items ii
LEFT JOIN inventory_transactions it ON it.item_id = ii.id
GROUP BY ii.id, ii.company_id, ii.item_name, ii.category, ii.industry, ii.unit, ii.min_stock, ii.reorder_level;

-- ============================================================
-- GROUP 10: TASKS
-- ============================================================

CREATE TABLE tasks (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  title           TEXT NOT NULL,
  description     TEXT,
  industry        industry_type NOT NULL DEFAULT 'shared',
  entity_type     TEXT,
  entity_id       UUID,
  task_type       TEXT NOT NULL DEFAULT 'one_time' CHECK (task_type IN (
    'one_time', 'daily', 'weekly', 'monthly', 'custom'
  )),
  priority        task_priority NOT NULL DEFAULT 'medium',
  status          task_status NOT NULL DEFAULT 'pending',
  assigned_to     TEXT,
  start_time      TIMESTAMPTZ,
  due_time        TIMESTAMPTZ,
  completed_at    TIMESTAMPTZ,
  verified_by     UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  photo_url       TEXT,
  notes           TEXT,
  recurrence_rule TEXT,
  parent_task_id  UUID REFERENCES tasks(id) ON DELETE SET NULL,
  created_by      UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- GROUP 11: NOTIFICATIONS
-- ============================================================

CREATE TABLE notifications (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  partner_id      UUID REFERENCES partners(id) ON DELETE CASCADE,
  title           TEXT NOT NULL,
  body            TEXT NOT NULL,
  type            TEXT NOT NULL,
  reference_type  TEXT,
  reference_id    UUID,
  industry        industry_type,
  is_read         BOOLEAN NOT NULL DEFAULT FALSE,
  read_at         TIMESTAMPTZ,
  delivered_push  BOOLEAN NOT NULL DEFAULT FALSE,
  delivered_email BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- GROUP 12: DOCUMENTS
-- ============================================================

CREATE TABLE documents (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  document_type   TEXT NOT NULL,
  document_number TEXT,
  document_date   DATE,
  due_date        DATE,
  industry        industry_type,
  entity_type     TEXT,
  entity_id       UUID,
  storage_path    TEXT NOT NULL,
  file_name       TEXT NOT NULL,
  file_size       BIGINT,
  mime_type       TEXT,
  amount          NUMERIC(15,2),
  description     TEXT,
  uploaded_by     UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- ENTITY LINKS (cross-module relationships)
-- ============================================================

CREATE TABLE entity_links (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id   UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  source_type  TEXT NOT NULL,
  source_id    UUID NOT NULL,
  target_type  TEXT NOT NULL,
  target_id    UUID NOT NULL,
  link_type    TEXT NOT NULL DEFAULT 'related',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(company_id, source_type, source_id, target_type, target_id)
);
-- ============================================================
-- HR Industries ERP
-- Migration 003: Indexes and Row Level Security
-- ============================================================

-- ============================================================
-- INDEXES
-- ============================================================

-- Companies & Partners
CREATE INDEX idx_partners_company_id ON partners(company_id);
CREATE INDEX idx_partners_user_id ON partners(user_id);

-- Accounts
CREATE INDEX idx_accounts_company_id ON accounts(company_id);
CREATE INDEX idx_accounts_account_type ON accounts(company_id, account_type);

-- Journal entries
CREATE INDEX idx_je_company_date ON journal_entries(company_id, entry_date DESC);
CREATE INDEX idx_je_status ON journal_entries(company_id, status);
CREATE INDEX idx_je_industry ON journal_entries(company_id, industry);
CREATE INDEX idx_je_reference ON journal_entries(company_id, reference_type, reference_id);
CREATE INDEX idx_jl_journal_id ON journal_lines(journal_entry_id);
CREATE INDEX idx_jl_account_id ON journal_lines(account_id);
CREATE INDEX idx_jl_entity ON journal_lines(entity_type, entity_id);

-- Bills & Invoices
CREATE INDEX idx_bills_company ON bills(company_id, bill_date DESC);
CREATE INDEX idx_bills_supplier ON bills(company_id, supplier_id);
CREATE INDEX idx_bills_status ON bills(company_id, status);
CREATE INDEX idx_bills_due_date ON bills(company_id, due_date);
CREATE INDEX idx_bills_entity ON bills(company_id, entity_type, entity_id);

CREATE INDEX idx_invoices_company ON invoices(company_id, invoice_date DESC);
CREATE INDEX idx_invoices_customer ON invoices(company_id, customer_id);
CREATE INDEX idx_invoices_status ON invoices(company_id, status);

-- Payments
CREATE INDEX idx_payments_company ON payments(company_id, created_at DESC);
CREATE INDEX idx_payments_status ON payments(company_id, status);
CREATE INDEX idx_payments_industry ON payments(company_id, industry);

-- Approvals
CREATE INDEX idx_approval_requests_payment ON approval_requests(payment_id);
CREATE INDEX idx_approval_votes_request ON approval_votes(approval_request_id);

-- Dairy
CREATE INDEX idx_cows_company ON cows(company_id);
CREATE INDEX idx_cows_status ON cows(company_id, status);
CREATE INDEX idx_milk_records_cow_date ON milk_records(cow_id, collection_date DESC);
CREATE INDEX idx_milk_records_company_date ON milk_records(company_id, collection_date DESC);
CREATE INDEX idx_cow_health_cow ON cow_health_records(cow_id);
CREATE INDEX idx_cow_breeding_cow ON cow_breeding_records(cow_id);

-- Poultry
CREATE INDEX idx_batches_company ON poultry_batches(company_id);
CREATE INDEX idx_bird_counts_batch_date ON poultry_bird_counts(batch_id, record_date DESC);
CREATE INDEX idx_egg_collections_batch_date ON egg_collections(batch_id, collection_date DESC);

-- Paper
CREATE INDEX idx_machines_company ON paper_machines(company_id);
CREATE INDEX idx_production_machine_date ON paper_production(machine_id, production_date DESC);
CREATE INDEX idx_maintenance_machine ON machine_maintenance(machine_id);
CREATE INDEX idx_maintenance_status ON machine_maintenance(company_id, status);

-- Inventory
CREATE INDEX idx_inv_items_company ON inventory_items(company_id, industry);
CREATE INDEX idx_inv_transactions_item ON inventory_transactions(item_id, transaction_date DESC);
CREATE INDEX idx_inv_transactions_entity ON inventory_transactions(entity_type, entity_id);

-- Tasks
CREATE INDEX idx_tasks_company ON tasks(company_id);
CREATE INDEX idx_tasks_entity ON tasks(entity_type, entity_id);
CREATE INDEX idx_tasks_status ON tasks(company_id, status);
CREATE INDEX idx_tasks_due ON tasks(company_id, due_time);
CREATE INDEX idx_tasks_industry ON tasks(company_id, industry);

-- Notifications
CREATE INDEX idx_notifications_partner ON notifications(partner_id, is_read, created_at DESC);
CREATE INDEX idx_notifications_company ON notifications(company_id, created_at DESC);

-- Documents
CREATE INDEX idx_documents_company ON documents(company_id, created_at DESC);
CREATE INDEX idx_documents_entity ON documents(entity_type, entity_id);

-- Audit
CREATE INDEX idx_audit_company ON audit_logs(company_id, created_at DESC);
CREATE INDEX idx_audit_record ON audit_logs(table_name, record_id);

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

-- Enable RLS on all tables
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE journal_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE journal_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE bank_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE approval_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE approval_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE cows ENABLE ROW LEVEL SECURITY;
ALTER TABLE milk_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE cow_health_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE cow_breeding_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE poultry_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE poultry_bird_counts ENABLE ROW LEVEL SECURITY;
ALTER TABLE egg_collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE poultry_health_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE paper_machines ENABLE ROW LEVEL SECURITY;
ALTER TABLE paper_production ENABLE ROW LEVEL SECURITY;
ALTER TABLE machine_maintenance ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE entity_links ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- HELPER FUNCTION: Get user's company_id from JWT / partners table
-- ============================================================

CREATE OR REPLACE FUNCTION get_user_company_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT company_id
  FROM partners
  WHERE user_id = auth.uid()
    AND status = 'active'
  LIMIT 1;
$$;

-- ============================================================
-- BASE RLS POLICIES: Company isolation
-- Active partners can read all company data
-- ============================================================

-- Companies: partners can see their company
CREATE POLICY "partners_view_own_company" ON companies
  FOR SELECT
  USING (id = get_user_company_id());

-- Partners: can see all partners in their company
CREATE POLICY "partners_view_company_partners" ON partners
  FOR SELECT
  USING (company_id = get_user_company_id());

-- Partners: only owner can manage partners
CREATE POLICY "owner_manage_partners" ON partners
  FOR ALL
  USING (
    company_id = get_user_company_id()
    AND EXISTS (
      SELECT 1 FROM partners p
      WHERE p.user_id = auth.uid()
        AND p.company_id = get_user_company_id()
        AND p.role = 'owner'
    )
  );

-- Audit logs: read only
CREATE POLICY "partners_view_audit_logs" ON audit_logs
  FOR SELECT
  USING (company_id = get_user_company_id());

-- NO INSERT/UPDATE/DELETE directly (only triggers)
CREATE POLICY "audit_logs_no_direct_write" ON audit_logs
  FOR INSERT WITH CHECK (FALSE);

CREATE POLICY "audit_logs_no_update" ON audit_logs
  FOR UPDATE WITH CHECK (FALSE);

CREATE POLICY "audit_logs_no_delete" ON audit_logs
  FOR DELETE USING (FALSE);

-- Accounts
CREATE POLICY "partners_access_accounts" ON accounts
  FOR ALL
  USING (company_id = get_user_company_id());

-- Journal entries: read + create draft, NO direct posting
CREATE POLICY "partners_view_journals" ON journal_entries
  FOR SELECT
  USING (company_id = get_user_company_id());

CREATE POLICY "partners_create_draft_journals" ON journal_entries
  FOR INSERT
  WITH CHECK (
    company_id = get_user_company_id()
    AND status = 'draft'
  );

-- NO direct updates to posted entries
CREATE POLICY "partners_cannot_post_journals" ON journal_entries
  FOR UPDATE
  USING (
    company_id = get_user_company_id()
    AND status = 'draft'
  );

-- Journal lines
CREATE POLICY "partners_access_journal_lines" ON journal_lines
  FOR ALL
  USING (company_id = get_user_company_id());

-- Suppliers, Customers, Bills, Invoices, etc.
-- Apply company isolation for all remaining tables

DO $$
DECLARE
  t TEXT;
  tables TEXT[] := ARRAY[
    'suppliers', 'customers', 'bills', 'invoices', 'invoice_lines',
    'bank_accounts', 'payments', 'payment_allocations',
    'approval_requests', 'approval_votes',
    'cows', 'milk_records', 'cow_health_records', 'cow_breeding_records',
    'poultry_batches', 'poultry_bird_counts', 'egg_collections', 'poultry_health_records',
    'paper_machines', 'paper_production', 'machine_maintenance',
    'inventory_items', 'inventory_transactions',
    'tasks', 'notifications', 'documents', 'entity_links'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format(
      'CREATE POLICY "company_isolation_%s" ON %I
       FOR ALL
       USING (company_id = get_user_company_id())',
      t, t
    );
  END LOOP;
END $$;

-- Approval votes: only own partner can vote
CREATE POLICY "own_vote_insert" ON approval_votes
  FOR INSERT
  WITH CHECK (
    company_id = get_user_company_id()
    AND partner_id = (
      SELECT id FROM partners WHERE user_id = auth.uid() LIMIT 1
    )
  );

-- Notifications: each partner sees their own + broadcasts (partner_id IS NULL)
DROP POLICY IF EXISTS "company_isolation_notifications" ON notifications;
CREATE POLICY "partner_own_notifications" ON notifications
  FOR SELECT
  USING (
    company_id = get_user_company_id()
    AND (
      partner_id IS NULL
      OR partner_id = (SELECT id FROM partners WHERE user_id = auth.uid() LIMIT 1)
    )
  );
-- ============================================================
-- HR Industries ERP
-- Migration 004: Database Functions and Triggers
-- ============================================================

-- ============================================================
-- AUDIT TRIGGER FUNCTION
-- ============================================================

CREATE OR REPLACE FUNCTION fn_audit_trigger()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_partner_name TEXT;
BEGIN
  -- Try to get partner name
  SELECT name INTO v_partner_name
  FROM partners
  WHERE user_id = auth.uid()
  LIMIT 1;

  INSERT INTO audit_logs (
    company_id,
    user_id,
    partner_name,
    table_name,
    record_id,
    action,
    old_data,
    new_data
  )
  VALUES (
    COALESCE(NEW.company_id, OLD.company_id),
    auth.uid(),
    v_partner_name,
    TG_TABLE_NAME,
    COALESCE(NEW.id, OLD.id),
    TG_OP,
    CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN to_jsonb(OLD) END,
    CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN to_jsonb(NEW) END
  );

  RETURN COALESCE(NEW, OLD);
END;
$$;

-- Apply audit triggers to financial tables
CREATE TRIGGER audit_journal_entries
  AFTER INSERT OR UPDATE OR DELETE ON journal_entries
  FOR EACH ROW EXECUTE FUNCTION fn_audit_trigger();

CREATE TRIGGER audit_payments
  AFTER INSERT OR UPDATE OR DELETE ON payments
  FOR EACH ROW EXECUTE FUNCTION fn_audit_trigger();

CREATE TRIGGER audit_bills
  AFTER INSERT OR UPDATE OR DELETE ON bills
  FOR EACH ROW EXECUTE FUNCTION fn_audit_trigger();

CREATE TRIGGER audit_invoices
  AFTER INSERT OR UPDATE OR DELETE ON invoices
  FOR EACH ROW EXECUTE FUNCTION fn_audit_trigger();

CREATE TRIGGER audit_approval_votes
  AFTER INSERT OR UPDATE OR DELETE ON approval_votes
  FOR EACH ROW EXECUTE FUNCTION fn_audit_trigger();

CREATE TRIGGER audit_partners
  AFTER INSERT OR UPDATE OR DELETE ON partners
  FOR EACH ROW EXECUTE FUNCTION fn_audit_trigger();

-- ============================================================
-- UPDATED_AT TRIGGER
-- ============================================================

CREATE OR REPLACE FUNCTION fn_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- Apply to all tables with updated_at
DO $$
DECLARE
  t TEXT;
  tables TEXT[] := ARRAY[
    'companies', 'partners', 'accounts', 'journal_entries',
    'suppliers', 'customers', 'bills', 'invoices',
    'bank_accounts', 'payments', 'approval_requests',
    'cows', 'poultry_batches', 'paper_machines',
    'inventory_items', 'tasks', 'machine_maintenance'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format(
      'CREATE TRIGGER set_updated_at_%s
       BEFORE UPDATE ON %I
       FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at()',
      t, t
    );
  END LOOP;
END $$;

-- ============================================================
-- BILL STATUS AUTO-UPDATE
-- ============================================================

CREATE OR REPLACE FUNCTION fn_update_bill_status()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.paid_amount = 0 THEN
    -- Don't change status back to draft
    NULL;
  ELSIF NEW.paid_amount >= NEW.total_amount THEN
    NEW.status = 'paid';
  ELSIF NEW.paid_amount > 0 THEN
    NEW.status = 'partial';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER update_bill_status
  BEFORE UPDATE OF paid_amount ON bills
  FOR EACH ROW
  WHEN (NEW.paid_amount IS DISTINCT FROM OLD.paid_amount)
  EXECUTE FUNCTION fn_update_bill_status();

CREATE TRIGGER update_invoice_status
  BEFORE UPDATE OF paid_amount ON invoices
  FOR EACH ROW
  WHEN (NEW.paid_amount IS DISTINCT FROM OLD.paid_amount)
  EXECUTE FUNCTION fn_update_bill_status();

-- ============================================================
-- SEQUENCE GENERATORS
-- ============================================================

CREATE SEQUENCE IF NOT EXISTS seq_journal_entry_no START 1;
CREATE SEQUENCE IF NOT EXISTS seq_payment_no START 1;
CREATE SEQUENCE IF NOT EXISTS seq_bill_no START 1;
CREATE SEQUENCE IF NOT EXISTS seq_invoice_no START 1;

CREATE OR REPLACE FUNCTION generate_entry_number(prefix TEXT)
RETURNS TEXT
LANGUAGE sql
AS $$
  SELECT prefix || '-' || TO_CHAR(NOW(), 'YYYY') || '-' ||
         LPAD(nextval('seq_journal_entry_no')::TEXT, 6, '0');
$$;

CREATE OR REPLACE FUNCTION generate_payment_number()
RETURNS TEXT
LANGUAGE sql
AS $$
  SELECT 'PAY-' || TO_CHAR(NOW(), 'YYYY') || '-' ||
         LPAD(nextval('seq_payment_no')::TEXT, 6, '0');
$$;

CREATE OR REPLACE FUNCTION generate_bill_number()
RETURNS TEXT
LANGUAGE sql
AS $$
  SELECT 'BILL-' || TO_CHAR(NOW(), 'YYYY') || '-' ||
         LPAD(nextval('seq_bill_no')::TEXT, 6, '0');
$$;

CREATE OR REPLACE FUNCTION generate_invoice_number()
RETURNS TEXT
LANGUAGE sql
AS $$
  SELECT 'INV-' || TO_CHAR(NOW(), 'YYYY') || '-' ||
         LPAD(nextval('seq_invoice_no')::TEXT, 6, '0');
$$;

-- ============================================================
-- DASHBOARD SUMMARY FUNCTION
-- ============================================================

CREATE OR REPLACE FUNCTION get_dashboard_summary(p_company_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_fy_start DATE;
  v_result JSONB;
BEGIN
  -- Get financial year start
  SELECT
    CASE
      WHEN financial_year_start <= EXTRACT(MONTH FROM NOW())
      THEN DATE_TRUNC('year', NOW()) + MAKE_INTERVAL(months := financial_year_start - 1)
      ELSE DATE_TRUNC('year', NOW()) - INTERVAL '1 year' + MAKE_INTERVAL(months := financial_year_start - 1)
    END
  INTO v_fy_start
  FROM companies WHERE id = p_company_id;

  SELECT jsonb_build_object(
    'total_revenue',      COALESCE((
      SELECT SUM(jl.credit)
      FROM journal_lines jl
      JOIN journal_entries je ON je.id = jl.journal_entry_id
      JOIN accounts a ON a.id = jl.account_id
      WHERE je.company_id = p_company_id
        AND je.status = 'posted'
        AND je.entry_date >= v_fy_start
        AND a.account_type = 'revenue'
    ), 0),
    'total_expenses',     COALESCE((
      SELECT SUM(jl.debit)
      FROM journal_lines jl
      JOIN journal_entries je ON je.id = jl.journal_entry_id
      JOIN accounts a ON a.id = jl.account_id
      WHERE je.company_id = p_company_id
        AND je.status = 'posted'
        AND je.entry_date >= v_fy_start
        AND a.account_type = 'expense'
    ), 0),
    'cash_balance',       COALESCE((
      SELECT SUM(current_balance)
      FROM bank_accounts
      WHERE company_id = p_company_id AND is_active = true
    ), 0),
    'receivables',        COALESCE((
      SELECT SUM(outstanding)
      FROM invoices
      WHERE company_id = p_company_id
        AND status NOT IN ('paid', 'cancelled')
    ), 0),
    'payables',           COALESCE((
      SELECT SUM(outstanding)
      FROM bills
      WHERE company_id = p_company_id
        AND status NOT IN ('paid', 'cancelled')
    ), 0),
    'pending_approvals',  COALESCE((
      SELECT COUNT(*)
      FROM payments
      WHERE company_id = p_company_id
        AND status = 'pending_approval'
    ), 0),
    'bills_due',          COALESCE((
      SELECT COUNT(*)
      FROM bills
      WHERE company_id = p_company_id
        AND due_date <= NOW()
        AND status NOT IN ('paid', 'cancelled')
    ), 0)
  ) INTO v_result;

  -- Calculate net profit
  v_result = v_result || jsonb_build_object(
    'net_profit', (v_result->>'total_revenue')::NUMERIC - (v_result->>'total_expenses')::NUMERIC
  );

  RETURN v_result;
END;
$$;

-- ============================================================
-- INDUSTRY SUMMARY FUNCTION
-- ============================================================

CREATE OR REPLACE FUNCTION get_industry_summary(p_company_id UUID, p_industry industry_type)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_fy_start DATE;
  v_revenue NUMERIC;
  v_expenses NUMERIC;
BEGIN
  SELECT
    CASE
      WHEN financial_year_start <= EXTRACT(MONTH FROM NOW())
      THEN DATE_TRUNC('year', NOW()) + MAKE_INTERVAL(months := financial_year_start - 1)
      ELSE DATE_TRUNC('year', NOW()) - INTERVAL '1 year' + MAKE_INTERVAL(months := financial_year_start - 1)
    END
  INTO v_fy_start
  FROM companies WHERE id = p_company_id;

  SELECT COALESCE(SUM(jl.credit), 0)
  INTO v_revenue
  FROM journal_lines jl
  JOIN journal_entries je ON je.id = jl.journal_entry_id
  JOIN accounts a ON a.id = jl.account_id
  WHERE je.company_id = p_company_id
    AND je.status = 'posted'
    AND je.entry_date >= v_fy_start
    AND a.account_type = 'revenue'
    AND je.industry = p_industry;

  SELECT COALESCE(SUM(jl.debit), 0)
  INTO v_expenses
  FROM journal_lines jl
  JOIN journal_entries je ON je.id = jl.journal_entry_id
  JOIN accounts a ON a.id = jl.account_id
  WHERE je.company_id = p_company_id
    AND je.status = 'posted'
    AND je.entry_date >= v_fy_start
    AND a.account_type = 'expense'
    AND je.industry = p_industry;

  RETURN jsonb_build_object(
    'revenue', v_revenue,
    'expenses', v_expenses,
    'net_profit', v_revenue - v_expenses
  );
END;
$$;

-- ============================================================
-- MONTHLY REVENUE & EXPENSES FUNCTION
-- ============================================================

CREATE OR REPLACE FUNCTION get_monthly_revenue_expenses(
  p_company_id UUID,
  p_months INT DEFAULT 6
)
RETURNS TABLE(month TEXT, revenue NUMERIC, expenses NUMERIC)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  WITH months AS (
    SELECT
      date_trunc('month', NOW() - (i || ' months')::INTERVAL) AS month_start
    FROM generate_series(p_months - 1, 0, -1) AS i
  ),
  rev AS (
    SELECT
      date_trunc('month', je.entry_date) AS m,
      COALESCE(SUM(jl.credit), 0) AS total_revenue
    FROM journal_lines jl
    JOIN journal_entries je ON je.id = jl.journal_entry_id
    JOIN accounts a ON a.id = jl.account_id
    WHERE je.company_id = p_company_id
      AND je.status = 'posted'
      AND a.account_type = 'revenue'
      AND je.entry_date >= date_trunc('month', NOW() - ((p_months - 1) || ' months')::INTERVAL)
    GROUP BY date_trunc('month', je.entry_date)
  ),
  exp AS (
    SELECT
      date_trunc('month', je.entry_date) AS m,
      COALESCE(SUM(jl.debit), 0) AS total_expenses
    FROM journal_lines jl
    JOIN journal_entries je ON je.id = jl.journal_entry_id
    JOIN accounts a ON a.id = jl.account_id
    WHERE je.company_id = p_company_id
      AND je.status = 'posted'
      AND a.account_type = 'expense'
      AND je.entry_date >= date_trunc('month', NOW() - ((p_months - 1) || ' months')::INTERVAL)
    GROUP BY date_trunc('month', je.entry_date)
  )
  SELECT
    TO_CHAR(months.month_start, 'Mon') AS month,
    COALESCE(rev.total_revenue, 0) AS revenue,
    COALESCE(exp.total_expenses, 0) AS expenses
  FROM months
  LEFT JOIN rev ON rev.m = months.month_start
  LEFT JOIN exp ON exp.m = months.month_start
  ORDER BY months.month_start;
END;
$$;

-- ============================================================
-- CURRENT STOCK FUNCTION
-- ============================================================

CREATE OR REPLACE FUNCTION get_item_stock(p_item_id UUID)
RETURNS NUMERIC
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT COALESCE(SUM(quantity), 0)
  FROM inventory_transactions
  WHERE item_id = p_item_id;
$$;

-- ============================================================
-- ACCOUNT BALANCE FUNCTION
-- ============================================================

CREATE OR REPLACE FUNCTION get_account_balance(
  p_account_id UUID,
  p_as_of_date DATE DEFAULT CURRENT_DATE
)
RETURNS NUMERIC
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
AS $$
DECLARE
  v_account_type account_type;
  v_total_debit NUMERIC;
  v_total_credit NUMERIC;
BEGIN
  SELECT a.account_type INTO v_account_type
  FROM accounts a WHERE a.id = p_account_id;

  SELECT
    COALESCE(SUM(jl.debit), 0),
    COALESCE(SUM(jl.credit), 0)
  INTO v_total_debit, v_total_credit
  FROM journal_lines jl
  JOIN journal_entries je ON je.id = jl.journal_entry_id
  WHERE jl.account_id = p_account_id
    AND je.status = 'posted'
    AND je.entry_date <= p_as_of_date;

  -- Normal balance: assets/expenses debit; liabilities/equity/revenue credit
  IF v_account_type IN ('asset', 'expense') THEN
    RETURN v_total_debit - v_total_credit;
  ELSE
    RETURN v_total_credit - v_total_debit;
  END IF;
END;
$$;
-- ============================================================
-- HR Industries ERP
-- Migration 005: Default Chart of Accounts Seeding
-- This runs as a function call after company creation
-- ============================================================

CREATE OR REPLACE FUNCTION seed_chart_of_accounts(p_company_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- ============================================================
  -- ASSETS (1xxx)
  -- ============================================================

  -- Current Assets
  INSERT INTO accounts (company_id, code, name, account_type, industry, is_cash, is_receivable)
  VALUES
    (p_company_id, '1000', 'Current Assets',         'asset', 'shared', FALSE, FALSE),
    (p_company_id, '1010', 'Cash in Hand',            'asset', 'shared', TRUE,  FALSE),
    (p_company_id, '1020', 'Petty Cash',              'asset', 'shared', TRUE,  FALSE),
    (p_company_id, '1030', 'Bank Account – Primary',  'asset', 'shared', FALSE, FALSE),
    (p_company_id, '1040', 'Bank Account – Secondary','asset', 'shared', FALSE, FALSE),
    (p_company_id, '1100', 'Accounts Receivable',     'asset', 'shared', FALSE, TRUE),
    (p_company_id, '1110', 'Milk Sales Receivable',   'asset', 'dairy',  FALSE, TRUE),
    (p_company_id, '1120', 'Egg Sales Receivable',    'asset', 'poultry',FALSE, TRUE),
    (p_company_id, '1130', 'Paper Sales Receivable',  'asset', 'paper',  FALSE, TRUE),
    (p_company_id, '1200', 'Inventory – Dairy',       'asset', 'dairy',  FALSE, FALSE),
    (p_company_id, '1210', 'Grass & Feed Stock',      'asset', 'dairy',  FALSE, FALSE),
    (p_company_id, '1220', 'Dairy Medicines Stock',   'asset', 'dairy',  FALSE, FALSE),
    (p_company_id, '1300', 'Inventory – Poultry',     'asset', 'poultry',FALSE, FALSE),
    (p_company_id, '1310', 'Poultry Feed Stock',      'asset', 'poultry',FALSE, FALSE),
    (p_company_id, '1320', 'Poultry Vaccines Stock',  'asset', 'poultry',FALSE, FALSE),
    (p_company_id, '1400', 'Inventory – Paper',       'asset', 'paper',  FALSE, FALSE),
    (p_company_id, '1410', 'Raw Materials Stock',     'asset', 'paper',  FALSE, FALSE),
    (p_company_id, '1420', 'Finished Goods Stock',    'asset', 'paper',  FALSE, FALSE),
    (p_company_id, '1430', 'Spare Parts Stock',       'asset', 'paper',  FALSE, FALSE);

  -- Fixed Assets
  INSERT INTO accounts (company_id, code, name, account_type, industry)
  VALUES
    (p_company_id, '1500', 'Fixed Assets',            'asset', 'shared'),
    (p_company_id, '1510', 'Livestock – Cows',        'asset', 'dairy'),
    (p_company_id, '1520', 'Poultry Birds',           'asset', 'poultry'),
    (p_company_id, '1530', 'Paper Machines',          'asset', 'paper'),
    (p_company_id, '1540', 'Buildings & Land',        'asset', 'shared'),
    (p_company_id, '1550', 'Vehicles',                'asset', 'shared'),
    (p_company_id, '1560', 'Accumulated Depreciation','asset', 'shared');

  -- ============================================================
  -- LIABILITIES (2xxx)
  -- ============================================================

  INSERT INTO accounts (company_id, code, name, account_type, industry, is_payable)
  VALUES
    (p_company_id, '2000', 'Current Liabilities',         'liability', 'shared', FALSE),
    (p_company_id, '2010', 'Accounts Payable',            'liability', 'shared', TRUE),
    (p_company_id, '2020', 'Payable – Feed Suppliers',    'liability', 'dairy',  TRUE),
    (p_company_id, '2030', 'Payable – Poultry Suppliers', 'liability', 'poultry',TRUE),
    (p_company_id, '2040', 'Payable – Paper Suppliers',   'liability', 'paper',  TRUE),
    (p_company_id, '2050', 'Salary Payable',              'liability', 'shared', FALSE),
    (p_company_id, '2060', 'GST Payable',                 'liability', 'shared', FALSE),
    (p_company_id, '2070', 'Advances Received',           'liability', 'shared', FALSE),
    (p_company_id, '2100', 'Long-Term Liabilities',       'liability', 'shared', FALSE),
    (p_company_id, '2110', 'Bank Loans',                  'liability', 'shared', FALSE);

  -- ============================================================
  -- EQUITY (3xxx)
  -- ============================================================

  INSERT INTO accounts (company_id, code, name, account_type, industry)
  VALUES
    (p_company_id, '3000', 'Partners'' Equity',           'equity', 'shared'),
    (p_company_id, '3010', 'Partner Capital – Common',    'equity', 'shared'),
    (p_company_id, '3020', 'Partner Drawing – Common',    'equity', 'shared'),
    (p_company_id, '3030', 'Retained Earnings',           'equity', 'shared'),
    (p_company_id, '3040', 'Current Year Profit/Loss',    'equity', 'shared');

  -- ============================================================
  -- REVENUE (4xxx)
  -- ============================================================

  INSERT INTO accounts (company_id, code, name, account_type, industry)
  VALUES
    -- Dairy Revenue
    (p_company_id, '4000', 'Revenue – Dairy',         'revenue', 'dairy'),
    (p_company_id, '4010', 'Milk Sales',              'revenue', 'dairy'),
    (p_company_id, '4020', 'Calf Sales',              'revenue', 'dairy'),
    (p_company_id, '4030', 'Dung Sales',              'revenue', 'dairy'),
    (p_company_id, '4040', 'Other Dairy Income',      'revenue', 'dairy'),
    -- Poultry Revenue
    (p_company_id, '4100', 'Revenue – Poultry',       'revenue', 'poultry'),
    (p_company_id, '4110', 'Egg Sales',               'revenue', 'poultry'),
    (p_company_id, '4120', 'Bird Sales',              'revenue', 'poultry'),
    (p_company_id, '4130', 'Other Poultry Income',    'revenue', 'poultry'),
    -- Paper Revenue
    (p_company_id, '4200', 'Revenue – Paper',         'revenue', 'paper'),
    (p_company_id, '4210', 'Paper Sales',             'revenue', 'paper'),
    (p_company_id, '4220', 'Scrap Sales',             'revenue', 'paper'),
    (p_company_id, '4230', 'Other Paper Income',      'revenue', 'paper');

  -- ============================================================
  -- EXPENSES (5xxx)
  -- ============================================================

  INSERT INTO accounts (company_id, code, name, account_type, industry)
  VALUES
    -- Dairy Expenses
    (p_company_id, '5000', 'Expenses – Dairy',           'expense', 'dairy'),
    (p_company_id, '5010', 'Grass Purchase',             'expense', 'dairy'),
    (p_company_id, '5020', 'Cattle Feed',                'expense', 'dairy'),
    (p_company_id, '5030', 'Veterinary Expenses',        'expense', 'dairy'),
    (p_company_id, '5040', 'Dairy Medicines',            'expense', 'dairy'),
    (p_company_id, '5050', 'Cow Purchase',               'expense', 'dairy'),
    (p_company_id, '5060', 'Dairy Labour / Salaries',    'expense', 'dairy'),
    (p_company_id, '5070', 'Dairy Electricity',          'expense', 'dairy'),
    (p_company_id, '5080', 'Dairy Transport',            'expense', 'dairy'),
    (p_company_id, '5090', 'Dairy Maintenance',          'expense', 'dairy'),
    (p_company_id, '5099', 'Other Dairy Expenses',       'expense', 'dairy'),
    -- Poultry Expenses
    (p_company_id, '5100', 'Expenses – Poultry',         'expense', 'poultry'),
    (p_company_id, '5110', 'Poultry Feed',               'expense', 'poultry'),
    (p_company_id, '5120', 'Poultry Medicines',          'expense', 'poultry'),
    (p_company_id, '5130', 'Poultry Vaccines',           'expense', 'poultry'),
    (p_company_id, '5140', 'Bird Purchase',              'expense', 'poultry'),
    (p_company_id, '5150', 'Poultry Labour / Salaries',  'expense', 'poultry'),
    (p_company_id, '5160', 'Poultry Electricity',        'expense', 'poultry'),
    (p_company_id, '5170', 'Poultry Transport',          'expense', 'poultry'),
    (p_company_id, '5199', 'Other Poultry Expenses',     'expense', 'poultry'),
    -- Paper Expenses
    (p_company_id, '5200', 'Expenses – Paper',           'expense', 'paper'),
    (p_company_id, '5210', 'Raw Materials',              'expense', 'paper'),
    (p_company_id, '5220', 'Chemicals',                  'expense', 'paper'),
    (p_company_id, '5230', 'Paper Labour / Salaries',    'expense', 'paper'),
    (p_company_id, '5240', 'Paper Electricity',          'expense', 'paper'),
    (p_company_id, '5250', 'Machine Maintenance',        'expense', 'paper'),
    (p_company_id, '5260', 'Spare Parts',                'expense', 'paper'),
    (p_company_id, '5270', 'Paper Transport',            'expense', 'paper'),
    (p_company_id, '5299', 'Other Paper Expenses',       'expense', 'paper'),
    -- Shared Expenses
    (p_company_id, '5900', 'Shared Expenses',            'expense', 'shared'),
    (p_company_id, '5910', 'Office Expenses',            'expense', 'shared'),
    (p_company_id, '5920', 'Bank Charges',               'expense', 'shared'),
    (p_company_id, '5930', 'Depreciation',               'expense', 'shared'),
    (p_company_id, '5940', 'Interest Expense',           'expense', 'shared'),
    (p_company_id, '5950', 'Miscellaneous Expenses',     'expense', 'shared');

  -- Create default bank accounts linked to account codes
  INSERT INTO bank_accounts (
    company_id, account_id, name, account_type, opening_balance, current_balance
  )
  SELECT
    p_company_id,
    id,
    name,
    CASE
      WHEN code = '1010' THEN 'cash'
      WHEN code = '1020' THEN 'cash'
      ELSE 'current'
    END,
    0,
    0
  FROM accounts
  WHERE company_id = p_company_id
    AND code IN ('1010', '1020', '1030', '1040');

END;
$$;
