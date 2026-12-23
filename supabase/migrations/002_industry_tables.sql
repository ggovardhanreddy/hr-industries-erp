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
