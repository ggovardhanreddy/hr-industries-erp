# HR Industries – Complete Database Schema

## Naming Conventions

- All tables: `snake_case`, plural.
- Primary keys: `id UUID DEFAULT gen_random_uuid()`.
- Foreign keys: `{table_singular}_id UUID`.
- Timestamps: `created_at TIMESTAMPTZ DEFAULT NOW()`, `updated_at TIMESTAMPTZ`.
- Soft delete: `deleted_at TIMESTAMPTZ NULL`.
- Industry: `industry industry_type NOT NULL`.
- Company isolation: `company_id UUID NOT NULL REFERENCES companies(id)`.

---

## Schema Groups

### GROUP 1: CORE / COMPANY

```sql
-- Companies
CREATE TABLE companies (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            TEXT NOT NULL,
  legal_name      TEXT,
  registration_no TEXT,
  gst_number      TEXT,
  address         TEXT,
  city            TEXT,
  state           TEXT,
  country         TEXT DEFAULT 'India',
  phone           TEXT,
  email           TEXT,
  logo_url        TEXT,
  financial_year_start INT DEFAULT 4,  -- April
  currency        TEXT DEFAULT 'INR',
  timezone        TEXT DEFAULT 'Asia/Kolkata',
  settings        JSONB DEFAULT '{}',
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Partners (users with business interest)
CREATE TABLE partners (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id),
  user_id         UUID REFERENCES auth.users(id),
  name            TEXT NOT NULL,
  email           TEXT NOT NULL,
  phone           TEXT,
  role            TEXT NOT NULL DEFAULT 'partner', -- owner | partner
  capital_share   NUMERIC(5,2) DEFAULT 0,          -- percentage
  permissions     JSONB DEFAULT '[]',
  status          TEXT DEFAULT 'invited',          -- invited | active | suspended
  invited_at      TIMESTAMPTZ,
  joined_at       TIMESTAMPTZ,
  avatar_url      TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(company_id, email)
);

-- Industry type enum
CREATE TYPE industry_type AS ENUM ('dairy', 'poultry', 'paper', 'shared');

-- Audit log (append-only)
CREATE TABLE audit_logs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id),
  user_id         UUID REFERENCES auth.users(id),
  partner_name    TEXT,
  table_name      TEXT NOT NULL,
  record_id       UUID NOT NULL,
  action          TEXT NOT NULL,  -- INSERT | UPDATE | DELETE | POST | APPROVE | REJECT
  old_data        JSONB,
  new_data        JSONB,
  diff            JSONB,
  ip_address      INET,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);
```

---

### GROUP 2: CHART OF ACCOUNTS & ACCOUNTING ENGINE

```sql
-- Account types
CREATE TYPE account_type AS ENUM (
  'asset', 'liability', 'equity', 'revenue', 'expense'
);

-- Chart of accounts
CREATE TABLE accounts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id),
  code            TEXT NOT NULL,
  name            TEXT NOT NULL,
  account_type    account_type NOT NULL,
  parent_id       UUID REFERENCES accounts(id),
  industry        industry_type DEFAULT 'shared',
  is_bank         BOOLEAN DEFAULT FALSE,
  is_cash         BOOLEAN DEFAULT FALSE,
  is_receivable   BOOLEAN DEFAULT FALSE,
  is_payable      BOOLEAN DEFAULT FALSE,
  currency        TEXT DEFAULT 'INR',
  description     TEXT,
  is_active       BOOLEAN DEFAULT TRUE,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(company_id, code)
);

-- Journal entries (header)
CREATE TABLE journal_entries (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id),
  entry_number    TEXT NOT NULL,
  entry_date      DATE NOT NULL,
  description     TEXT NOT NULL,
  industry        industry_type NOT NULL DEFAULT 'shared',
  reference_type  TEXT,  -- bill | payment | receipt | transfer | manual | salary
  reference_id    UUID,
  status          TEXT DEFAULT 'draft',  -- draft | posted | reversed
  reversed_by     UUID REFERENCES journal_entries(id),
  total_debit     NUMERIC(15,2) NOT NULL DEFAULT 0,
  total_credit    NUMERIC(15,2) NOT NULL DEFAULT 0,
  posted_at       TIMESTAMPTZ,
  posted_by       UUID REFERENCES auth.users(id),
  created_by      UUID REFERENCES auth.users(id),
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(company_id, entry_number),
  CONSTRAINT balanced CHECK (total_debit = total_credit)
);

-- Journal lines (double-entry lines)
CREATE TABLE journal_lines (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id),
  journal_entry_id UUID NOT NULL REFERENCES journal_entries(id),
  account_id      UUID NOT NULL REFERENCES accounts(id),
  description     TEXT,
  debit           NUMERIC(15,2) NOT NULL DEFAULT 0,
  credit          NUMERIC(15,2) NOT NULL DEFAULT 0,
  entity_type     TEXT,   -- cow | batch | machine | partner | supplier | customer
  entity_id       UUID,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT one_side CHECK (
    (debit > 0 AND credit = 0) OR (credit > 0 AND debit = 0) OR (debit = 0 AND credit = 0)
  )
);
```

---

### GROUP 3: PARTNERS, SUPPLIERS, CUSTOMERS

```sql
-- Suppliers
CREATE TABLE suppliers (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id),
  name            TEXT NOT NULL,
  code            TEXT,
  phone           TEXT,
  email           TEXT,
  address         TEXT,
  gst_number      TEXT,
  industry        industry_type DEFAULT 'shared',
  category        TEXT,
  account_id      UUID REFERENCES accounts(id),
  opening_balance NUMERIC(15,2) DEFAULT 0,
  is_active       BOOLEAN DEFAULT TRUE,
  notes           TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW(),
  deleted_at      TIMESTAMPTZ
);

-- Customers
CREATE TABLE customers (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id),
  name            TEXT NOT NULL,
  code            TEXT,
  phone           TEXT,
  email           TEXT,
  address         TEXT,
  gst_number      TEXT,
  industry        industry_type DEFAULT 'shared',
  category        TEXT,
  account_id      UUID REFERENCES accounts(id),
  opening_balance NUMERIC(15,2) DEFAULT 0,
  is_active       BOOLEAN DEFAULT TRUE,
  notes           TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW(),
  deleted_at      TIMESTAMPTZ
);
```

---

### GROUP 4: BILLS AND INVOICES

```sql
CREATE TYPE bill_status AS ENUM ('draft', 'pending', 'approved', 'paid', 'partial', 'overdue', 'cancelled');

-- Purchase bills (supplier → company)
CREATE TABLE bills (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id),
  bill_number     TEXT NOT NULL,
  supplier_id     UUID NOT NULL REFERENCES suppliers(id),
  industry        industry_type NOT NULL,
  entity_type     TEXT,
  entity_id       UUID,
  bill_date       DATE NOT NULL,
  due_date        DATE,
  subtotal        NUMERIC(15,2) NOT NULL DEFAULT 0,
  tax_amount      NUMERIC(15,2) NOT NULL DEFAULT 0,
  total_amount    NUMERIC(15,2) NOT NULL DEFAULT 0,
  paid_amount     NUMERIC(15,2) NOT NULL DEFAULT 0,
  outstanding     NUMERIC(15,2) GENERATED ALWAYS AS (total_amount - paid_amount) STORED,
  status          bill_status DEFAULT 'draft',
  description     TEXT,
  attachment_url  TEXT,
  journal_entry_id UUID REFERENCES journal_entries(id),
  created_by      UUID REFERENCES auth.users(id),
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Sales invoices (company → customer)
CREATE TABLE invoices (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id),
  invoice_number  TEXT NOT NULL,
  customer_id     UUID NOT NULL REFERENCES customers(id),
  industry        industry_type NOT NULL,
  entity_type     TEXT,
  entity_id       UUID,
  invoice_date    DATE NOT NULL,
  due_date        DATE,
  subtotal        NUMERIC(15,2) NOT NULL DEFAULT 0,
  tax_amount      NUMERIC(15,2) NOT NULL DEFAULT 0,
  total_amount    NUMERIC(15,2) NOT NULL DEFAULT 0,
  paid_amount     NUMERIC(15,2) NOT NULL DEFAULT 0,
  outstanding     NUMERIC(15,2) GENERATED ALWAYS AS (total_amount - paid_amount) STORED,
  status          bill_status DEFAULT 'draft',
  description     TEXT,
  attachment_url  TEXT,
  journal_entry_id UUID REFERENCES journal_entries(id),
  created_by      UUID REFERENCES auth.users(id),
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Invoice / bill line items
CREATE TABLE invoice_lines (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id),
  invoice_id      UUID REFERENCES invoices(id),
  bill_id         UUID REFERENCES bills(id),
  description     TEXT NOT NULL,
  quantity        NUMERIC(12,3) NOT NULL DEFAULT 1,
  unit            TEXT,
  unit_price      NUMERIC(15,2) NOT NULL DEFAULT 0,
  tax_rate        NUMERIC(5,2) DEFAULT 0,
  tax_amount      NUMERIC(15,2) DEFAULT 0,
  line_total      NUMERIC(15,2) NOT NULL DEFAULT 0,
  account_id      UUID REFERENCES accounts(id),
  CONSTRAINT one_parent CHECK (
    (invoice_id IS NOT NULL AND bill_id IS NULL) OR
    (invoice_id IS NULL AND bill_id IS NOT NULL)
  )
);
```

---

### GROUP 5: BANK, CASH AND PAYMENTS

```sql
-- Bank and cash accounts
CREATE TABLE bank_accounts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id),
  account_id      UUID NOT NULL REFERENCES accounts(id),
  name            TEXT NOT NULL,
  account_number  TEXT,
  bank_name       TEXT,
  branch          TEXT,
  ifsc_code       TEXT,
  account_type    TEXT DEFAULT 'current',  -- current | savings | cash
  opening_balance NUMERIC(15,2) DEFAULT 0,
  current_balance NUMERIC(15,2) DEFAULT 0,
  is_active       BOOLEAN DEFAULT TRUE,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TYPE payment_status AS ENUM ('pending_approval', 'approved', 'rejected', 'paid', 'cancelled');

-- Payments (outgoing and incoming)
CREATE TABLE payments (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id),
  payment_number  TEXT NOT NULL,
  payment_type    TEXT NOT NULL,   -- outgoing | incoming
  industry        industry_type NOT NULL DEFAULT 'shared',
  payee_type      TEXT,            -- supplier | customer | partner | other
  payee_id        UUID,
  bank_account_id UUID REFERENCES bank_accounts(id),
  payment_method  TEXT,            -- bank_transfer | cash | cheque | upi
  amount          NUMERIC(15,2) NOT NULL,
  payment_date    DATE,
  reference       TEXT,
  description     TEXT,
  status          payment_status DEFAULT 'pending_approval',
  idempotency_key TEXT UNIQUE,
  journal_entry_id UUID REFERENCES journal_entries(id),
  initiated_by    UUID REFERENCES auth.users(id),
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Payment allocations (which bills/invoices this payment covers)
CREATE TABLE payment_allocations (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id),
  payment_id      UUID NOT NULL REFERENCES payments(id),
  bill_id         UUID REFERENCES bills(id),
  invoice_id      UUID REFERENCES invoices(id),
  amount          NUMERIC(15,2) NOT NULL,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Joint approval records
CREATE TABLE approval_requests (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id),
  payment_id      UUID NOT NULL REFERENCES payments(id),
  status          TEXT DEFAULT 'pending',  -- pending | fully_approved | rejected
  required_approvals INT DEFAULT 2,
  current_approvals  INT DEFAULT 0,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE approval_votes (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id),
  approval_request_id UUID NOT NULL REFERENCES approval_requests(id),
  partner_id      UUID NOT NULL REFERENCES partners(id),
  vote            TEXT NOT NULL,  -- approved | rejected
  comment         TEXT,
  voted_at        TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(approval_request_id, partner_id)
);
```

---

### GROUP 6: DAIRY MODULE

```sql
-- Cows
CREATE TABLE cows (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id),
  cow_id          TEXT NOT NULL,
  ear_tag         TEXT,
  name            TEXT,
  breed           TEXT,
  birth_date      DATE,
  purchase_date   DATE,
  purchase_price  NUMERIC(12,2),
  seller_id       UUID REFERENCES suppliers(id),
  shed            TEXT,
  section         TEXT,
  lactation_no    INT DEFAULT 0,
  status          TEXT DEFAULT 'active',  -- active | dry | pregnant | sold | dead
  photo_url       TEXT,
  notes           TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW(),
  deleted_at      TIMESTAMPTZ,
  UNIQUE(company_id, cow_id)
);

-- Milk collection records
CREATE TABLE milk_records (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id),
  cow_id          UUID NOT NULL REFERENCES cows(id),
  collection_date DATE NOT NULL,
  morning_qty     NUMERIC(8,2) DEFAULT 0,
  evening_qty     NUMERIC(8,2) DEFAULT 0,
  total_qty       NUMERIC(8,2) GENERATED ALWAYS AS (morning_qty + evening_qty) STORED,
  rejected_qty    NUMERIC(8,2) DEFAULT 0,
  fat_percent     NUMERIC(4,2),
  snf_percent     NUMERIC(4,2),
  recorded_by     UUID REFERENCES auth.users(id),
  verified_by     UUID REFERENCES auth.users(id),
  notes           TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Cow health records
CREATE TABLE cow_health_records (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id),
  cow_id          UUID NOT NULL REFERENCES cows(id),
  record_type     TEXT NOT NULL,  -- examination | vaccination | treatment | surgery
  record_date     DATE NOT NULL,
  symptoms        TEXT,
  diagnosis       TEXT,
  treatment       TEXT,
  medicines       JSONB DEFAULT '[]',
  dosage          TEXT,
  vet_name        TEXT,
  vet_contact     TEXT,
  next_visit_date DATE,
  cost            NUMERIC(10,2) DEFAULT 0,
  bill_id         UUID REFERENCES bills(id),
  notes           TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Breeding records
CREATE TABLE cow_breeding_records (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id),
  cow_id          UUID NOT NULL REFERENCES cows(id),
  event_type      TEXT NOT NULL,  -- heat | insemination | pregnancy_check | calving
  event_date      DATE NOT NULL,
  bull_name       TEXT,
  semen_type      TEXT,
  pregnancy_confirmed BOOLEAN,
  expected_calving DATE,
  actual_calving  DATE,
  calf_id         UUID REFERENCES cows(id),
  outcome         TEXT,
  notes           TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);
```

---

### GROUP 7: POULTRY MODULE

```sql
-- Poultry batches
CREATE TABLE poultry_batches (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id),
  batch_id        TEXT NOT NULL,
  batch_name      TEXT NOT NULL,
  breed           TEXT,
  bird_type       TEXT,            -- broiler | layer | breeder
  supplier_id     UUID REFERENCES suppliers(id),
  arrival_date    DATE NOT NULL,
  initial_quantity INT NOT NULL,
  purchase_rate   NUMERIC(10,2),
  house_location  TEXT,
  expected_cycle_days INT,
  status          TEXT DEFAULT 'active',  -- active | closed | sold
  notes           TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW(),
  deleted_at      TIMESTAMPTZ,
  UNIQUE(company_id, batch_id)
);

-- Daily bird count
CREATE TABLE poultry_bird_counts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id),
  batch_id        UUID NOT NULL REFERENCES poultry_batches(id),
  record_date     DATE NOT NULL,
  opening_count   INT NOT NULL,
  birds_received  INT DEFAULT 0,
  mortality       INT DEFAULT 0,
  mortality_reason TEXT,
  birds_sold      INT DEFAULT 0,
  birds_transferred INT DEFAULT 0,
  closing_count   INT GENERATED ALWAYS AS (opening_count + birds_received - mortality - birds_sold - birds_transferred) STORED,
  recorded_by     UUID REFERENCES auth.users(id),
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Egg collection
CREATE TABLE egg_collections (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id),
  batch_id        UUID NOT NULL REFERENCES poultry_batches(id),
  collection_date DATE NOT NULL,
  morning_count   INT DEFAULT 0,
  evening_count   INT DEFAULT 0,
  total_eggs      INT GENERATED ALWAYS AS (morning_count + evening_count) STORED,
  damaged_eggs    INT DEFAULT 0,
  rejected_eggs   INT DEFAULT 0,
  saleable_eggs   INT GENERATED ALWAYS AS (morning_count + evening_count - damaged_eggs - rejected_eggs) STORED,
  dispatched_eggs INT DEFAULT 0,
  customer_id     UUID REFERENCES customers(id),
  recorded_by     UUID REFERENCES auth.users(id),
  created_at      TIMESTAMPTZ DEFAULT NOW()
);
```

---

### GROUP 8: PAPER INDUSTRY MODULE

```sql
-- Paper machines
CREATE TABLE paper_machines (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id),
  machine_id      TEXT NOT NULL,
  machine_name    TEXT NOT NULL,
  manufacturer    TEXT,
  model           TEXT,
  serial_number   TEXT,
  purchase_value  NUMERIC(15,2),
  installation_date DATE,
  location        TEXT,
  department      TEXT,
  operator_name   TEXT,
  status          TEXT DEFAULT 'active',  -- active | idle | maintenance | breakdown
  notes           TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW(),
  deleted_at      TIMESTAMPTZ,
  UNIQUE(company_id, machine_id)
);

-- Production records
CREATE TABLE paper_production (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id),
  machine_id      UUID NOT NULL REFERENCES paper_machines(id),
  production_date DATE NOT NULL,
  shift           TEXT,            -- morning | evening | night
  target_output   NUMERIC(10,3),
  actual_output   NUMERIC(10,3),
  unit            TEXT DEFAULT 'kg',
  wastage         NUMERIC(10,3) DEFAULT 0,
  quality_result  TEXT,
  production_cost NUMERIC(12,2),
  notes           TEXT,
  recorded_by     UUID REFERENCES auth.users(id),
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Machine downtime / maintenance
CREATE TABLE machine_maintenance (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id),
  machine_id      UUID NOT NULL REFERENCES paper_machines(id),
  event_type      TEXT NOT NULL,  -- breakdown | scheduled | repair
  start_time      TIMESTAMPTZ NOT NULL,
  end_time        TIMESTAMPTZ,
  downtime_hours  NUMERIC(8,2),
  reason          TEXT,
  technician_name TEXT,
  repair_details  TEXT,
  cost            NUMERIC(12,2) DEFAULT 0,
  bill_id         UUID REFERENCES bills(id),
  status          TEXT DEFAULT 'open',  -- open | in_progress | resolved
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);
```

---

### GROUP 9: INVENTORY

```sql
-- Inventory items
CREATE TABLE inventory_items (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id),
  item_code       TEXT,
  item_name       TEXT NOT NULL,
  category        TEXT NOT NULL,
  industry        industry_type NOT NULL,
  unit            TEXT NOT NULL,
  min_stock       NUMERIC(12,3) DEFAULT 0,
  reorder_level   NUMERIC(12,3) DEFAULT 0,
  storage_location TEXT,
  supplier_id     UUID REFERENCES suppliers(id),
  account_id      UUID REFERENCES accounts(id),
  description     TEXT,
  is_active       BOOLEAN DEFAULT TRUE,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Inventory transactions (all stock movements)
CREATE TABLE inventory_transactions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id),
  item_id         UUID NOT NULL REFERENCES inventory_items(id),
  transaction_type TEXT NOT NULL,  -- opening | purchase | consumption | adjustment | transfer | waste
  transaction_date DATE NOT NULL,
  quantity        NUMERIC(12,3) NOT NULL,  -- positive = in, negative = out
  unit_cost       NUMERIC(12,2),
  total_cost      NUMERIC(15,2),
  entity_type     TEXT,
  entity_id       UUID,
  reference_type  TEXT,
  reference_id    UUID,
  notes           TEXT,
  created_by      UUID REFERENCES auth.users(id),
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- View: current stock (computed from transactions)
CREATE VIEW inventory_stock AS
SELECT
  item_id,
  SUM(quantity) AS current_stock
FROM inventory_transactions
GROUP BY item_id;
```

---

### GROUP 10: TASKS AND ACTIVITIES

```sql
CREATE TYPE task_priority AS ENUM ('low', 'medium', 'high', 'urgent');
CREATE TYPE task_status AS ENUM ('pending', 'in_progress', 'completed', 'rejected', 'overdue');

-- Tasks
CREATE TABLE tasks (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id),
  title           TEXT NOT NULL,
  description     TEXT,
  industry        industry_type NOT NULL DEFAULT 'shared',
  entity_type     TEXT,
  entity_id       UUID,
  task_type       TEXT DEFAULT 'one_time',  -- one_time | daily | weekly | monthly | custom
  priority        task_priority DEFAULT 'medium',
  status          task_status DEFAULT 'pending',
  assigned_to     TEXT,          -- employee name (operational record)
  start_time      TIMESTAMPTZ,
  due_time        TIMESTAMPTZ,
  completed_at    TIMESTAMPTZ,
  verified_by     UUID REFERENCES auth.users(id),
  photo_url       TEXT,
  notes           TEXT,
  recurrence_rule TEXT,          -- iCal RRULE string
  parent_task_id  UUID REFERENCES tasks(id),
  created_by      UUID REFERENCES auth.users(id),
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);
```

---

### GROUP 11: NOTIFICATIONS

```sql
-- Notifications
CREATE TABLE notifications (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id),
  partner_id      UUID REFERENCES partners(id),   -- NULL = all partners
  title           TEXT NOT NULL,
  body            TEXT NOT NULL,
  type            TEXT NOT NULL,
  reference_type  TEXT,
  reference_id    UUID,
  industry        industry_type,
  is_read         BOOLEAN DEFAULT FALSE,
  read_at         TIMESTAMPTZ,
  delivered_push  BOOLEAN DEFAULT FALSE,
  delivered_email BOOLEAN DEFAULT FALSE,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);
```

---

### GROUP 12: DOCUMENTS

```sql
-- Document store
CREATE TABLE documents (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES companies(id),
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
  uploaded_by     UUID REFERENCES auth.users(id),
  created_at      TIMESTAMPTZ DEFAULT NOW()
);
```

---

## Indexes (Critical)

```sql
-- company_id on every table (all filtered by company)
-- journal_entries: entry_date, status, industry
-- journal_lines: journal_entry_id, account_id, entity_id
-- bills: supplier_id, status, due_date, industry
-- payments: status, payment_date, industry
-- milk_records: cow_id, collection_date
-- poultry_bird_counts: batch_id, record_date
-- paper_production: machine_id, production_date
-- inventory_transactions: item_id, transaction_date
-- tasks: entity_id, status, due_time, industry
-- audit_logs: table_name, record_id, created_at
```
