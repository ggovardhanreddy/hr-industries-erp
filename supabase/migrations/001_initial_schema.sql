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
