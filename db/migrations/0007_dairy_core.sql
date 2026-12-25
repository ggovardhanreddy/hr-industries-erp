-- ============================================================
-- HR Industries ERP — D1 SQLite Schema
-- Migration 0007: Dairy Core — Calves, Medicine, Feed, Cleaning, Dung
-- ============================================================

PRAGMA foreign_keys = ON;

-- ============================================================
-- Extend cows table with missing dairy fields
-- ============================================================
ALTER TABLE cows ADD COLUMN IF NOT EXISTS gender TEXT DEFAULT 'female'
  CHECK (gender IN ('male', 'female'));
ALTER TABLE cows ADD COLUMN IF NOT EXISTS additional_photos TEXT DEFAULT '[]';
ALTER TABLE cows ADD COLUMN IF NOT EXISTS health_status TEXT DEFAULT 'healthy'
  CHECK (health_status IN ('healthy', 'sick', 'under_treatment', 'recovering', 'critical'));
ALTER TABLE cows ADD COLUMN IF NOT EXISTS breeding_status TEXT DEFAULT 'open'
  CHECK (breeding_status IN ('open', 'inseminated', 'pregnant', 'calved', 'dry'));
ALTER TABLE cows ADD COLUMN IF NOT EXISTS qr_code TEXT;
ALTER TABLE cows ADD COLUMN IF NOT EXISTS mother_id TEXT REFERENCES cows(id) ON DELETE SET NULL;
ALTER TABLE cows ADD COLUMN IF NOT EXISTS is_calf INTEGER NOT NULL DEFAULT 0;

-- ============================================================
-- Extend milk_records with extra sessions + verification
-- ============================================================
ALTER TABLE milk_records ADD COLUMN IF NOT EXISTS afternoon_qty REAL DEFAULT 0 CHECK (afternoon_qty >= 0);
ALTER TABLE milk_records ADD COLUMN IF NOT EXISTS collector_id TEXT REFERENCES employees(id) ON DELETE SET NULL;
ALTER TABLE milk_records ADD COLUMN IF NOT EXISTS session TEXT DEFAULT 'full_day'
  CHECK (session IN ('morning', 'evening', 'afternoon', 'full_day'));
ALTER TABLE milk_records ADD COLUMN IF NOT EXISTS verification_status TEXT DEFAULT 'pending'
  CHECK (verification_status IN ('pending', 'verified', 'disputed'));

-- ============================================================
-- TABLE: calves (dedicated calf management)
-- ============================================================
CREATE TABLE IF NOT EXISTS calves (
  id                TEXT NOT NULL PRIMARY KEY,
  company_id        TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  calf_id           TEXT NOT NULL,
  name              TEXT,
  mother_id         TEXT REFERENCES cows(id) ON DELETE SET NULL,
  father_name       TEXT,
  birth_date        TEXT NOT NULL,
  birth_time        TEXT,
  sex               TEXT NOT NULL DEFAULT 'female'
                      CHECK (sex IN ('male', 'female')),
  breed             TEXT,
  birth_weight_kg   REAL,
  photo_url         TEXT,
  additional_photos TEXT NOT NULL DEFAULT '[]',
  shed              TEXT,
  section           TEXT,
  weaning_date      TEXT,
  status            TEXT NOT NULL DEFAULT 'active'
                      CHECK (status IN ('active', 'weaned', 'sold', 'dead', 'transferred')),
  health_status     TEXT NOT NULL DEFAULT 'healthy'
                      CHECK (health_status IN ('healthy', 'sick', 'under_treatment', 'recovering')),
  qr_code           TEXT,
  notes             TEXT,
  created_at        TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at        TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at        TEXT,
  UNIQUE(company_id, calf_id)
);

-- ============================================================
-- TABLE: calf_weights (growth tracking)
-- ============================================================
CREATE TABLE IF NOT EXISTS calf_weights (
  id           TEXT NOT NULL PRIMARY KEY,
  company_id   TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  calf_id      TEXT NOT NULL REFERENCES calves(id) ON DELETE CASCADE,
  weigh_date   TEXT NOT NULL,
  weight_kg    REAL NOT NULL CHECK (weight_kg > 0),
  recorded_by  TEXT REFERENCES employees(id) ON DELETE SET NULL,
  notes        TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE: calf_milk_feeding (milk given to calves)
-- ============================================================
CREATE TABLE IF NOT EXISTS calf_milk_feeding (
  id           TEXT NOT NULL PRIMARY KEY,
  company_id   TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  calf_id      TEXT NOT NULL REFERENCES calves(id) ON DELETE CASCADE,
  feed_date    TEXT NOT NULL,
  morning_qty  REAL NOT NULL DEFAULT 0 CHECK (morning_qty >= 0),
  evening_qty  REAL NOT NULL DEFAULT 0 CHECK (evening_qty >= 0),
  total_qty    REAL GENERATED ALWAYS AS (morning_qty + evening_qty) VIRTUAL,
  feed_type    TEXT DEFAULT 'mothers_milk'
                 CHECK (feed_type IN ('mothers_milk', 'other_milk', 'milk_replacer', 'calf_starter')),
  recorded_by  TEXT REFERENCES employees(id) ON DELETE SET NULL,
  notes        TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE: medicine_items (central medicine master)
-- ============================================================
CREATE TABLE IF NOT EXISTS medicine_items (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  name            TEXT NOT NULL,
  generic_name    TEXT,
  category        TEXT NOT NULL DEFAULT 'general'
                    CHECK (category IN ('antibiotic', 'antiparasitic', 'vaccine', 'vitamin',
                                        'hormone', 'analgesic', 'supplement', 'disinfectant',
                                        'dewormer', 'general', 'other')),
  unit            TEXT NOT NULL DEFAULT 'ml'
                    CHECK (unit IN ('ml', 'mg', 'g', 'kg', 'tablet', 'capsule', 'sachet',
                                    'vial', 'tube', 'litre', 'dose', 'strip')),
  manufacturer    TEXT,
  current_stock   REAL NOT NULL DEFAULT 0 CHECK (current_stock >= 0),
  reorder_level   REAL NOT NULL DEFAULT 10,
  storage_info    TEXT,
  notes           TEXT,
  is_active       INTEGER NOT NULL DEFAULT 1,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE: medicine_batches (purchase batches with expiry)
-- ============================================================
CREATE TABLE IF NOT EXISTS medicine_batches (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  medicine_id     TEXT NOT NULL REFERENCES medicine_items(id) ON DELETE RESTRICT,
  batch_number    TEXT,
  supplier_id     TEXT REFERENCES suppliers(id) ON DELETE SET NULL,
  purchase_date   TEXT NOT NULL,
  expiry_date     TEXT,
  quantity        REAL NOT NULL CHECK (quantity > 0),
  unit_cost       REAL,
  remaining_qty   REAL NOT NULL,
  bill_id         TEXT REFERENCES bills(id) ON DELETE SET NULL,
  notes           TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE: prescriptions (vet authorisation required before admin)
-- ============================================================
CREATE TABLE IF NOT EXISTS prescriptions (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  health_record_id TEXT REFERENCES cow_health_records(id) ON DELETE SET NULL,
  entity_type     TEXT NOT NULL CHECK (entity_type IN ('cow', 'calf')),
  entity_id       TEXT NOT NULL,
  vet_name        TEXT NOT NULL,
  vet_contact     TEXT,
  prescription_date TEXT NOT NULL,
  diagnosis       TEXT,
  status          TEXT NOT NULL DEFAULT 'active'
                    CHECK (status IN ('active', 'completed', 'cancelled')),
  notes           TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE: prescription_items (each medicine line in a prescription)
-- ============================================================
CREATE TABLE IF NOT EXISTS prescription_items (
  id                TEXT NOT NULL PRIMARY KEY,
  company_id        TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  prescription_id   TEXT NOT NULL REFERENCES prescriptions(id) ON DELETE CASCADE,
  medicine_id       TEXT NOT NULL REFERENCES medicine_items(id) ON DELETE RESTRICT,
  dose_amount       REAL NOT NULL,
  dose_unit         TEXT NOT NULL,
  frequency         TEXT NOT NULL,            -- e.g. "twice daily"
  duration_days     INTEGER NOT NULL DEFAULT 1,
  route             TEXT,                     -- oral/injection/topical
  total_doses       INTEGER,
  doses_given       INTEGER NOT NULL DEFAULT 0,
  start_date        TEXT,
  end_date          TEXT,
  notes             TEXT,
  created_at        TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE: medicine_administrations (immutable admin record)
-- ============================================================
CREATE TABLE IF NOT EXISTS medicine_administrations (
  id                   TEXT NOT NULL PRIMARY KEY,
  company_id           TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  prescription_item_id TEXT REFERENCES prescription_items(id) ON DELETE RESTRICT,
  medicine_id          TEXT NOT NULL REFERENCES medicine_items(id) ON DELETE RESTRICT,
  medicine_batch_id    TEXT REFERENCES medicine_batches(id) ON DELETE RESTRICT,
  entity_type          TEXT NOT NULL CHECK (entity_type IN ('cow', 'calf')),
  entity_id            TEXT NOT NULL,
  administered_by      TEXT REFERENCES employees(id) ON DELETE SET NULL,
  admin_date           TEXT NOT NULL,
  admin_time           TEXT,
  quantity_used        REAL NOT NULL CHECK (quantity_used > 0),
  notes                TEXT,
  created_at           TEXT NOT NULL DEFAULT (datetime('now'))
  -- No UPDATE/DELETE — immutable transaction history
);

-- ============================================================
-- TABLE: feed_items (master list of feed types)
-- ============================================================
CREATE TABLE IF NOT EXISTS feed_items (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  name            TEXT NOT NULL,
  category        TEXT NOT NULL DEFAULT 'other'
                    CHECK (category IN ('green_grass', 'dry_grass', 'hay', 'silage',
                                        'concentrate', 'cattle_feed', 'mineral_mix',
                                        'supplement', 'straw', 'other')),
  unit            TEXT NOT NULL DEFAULT 'kg'
                    CHECK (unit IN ('kg', 'tonne', 'bundle', 'bag', 'litre')),
  current_stock   REAL NOT NULL DEFAULT 0 CHECK (current_stock >= 0),
  reorder_level   REAL NOT NULL DEFAULT 100,
  storage_location TEXT,
  notes           TEXT,
  is_active       INTEGER NOT NULL DEFAULT 1,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE: feed_transactions (stock in/out ledger)
-- ============================================================
CREATE TABLE IF NOT EXISTS feed_transactions (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  feed_item_id    TEXT NOT NULL REFERENCES feed_items(id) ON DELETE RESTRICT,
  transaction_type TEXT NOT NULL
                    CHECK (transaction_type IN ('purchase', 'distribution',
                                                'wastage', 'adjustment', 'transfer')),
  quantity        REAL NOT NULL,
  unit_cost       REAL,
  supplier_id     TEXT REFERENCES suppliers(id) ON DELETE SET NULL,
  bill_id         TEXT REFERENCES bills(id) ON DELETE SET NULL,
  reference       TEXT,
  notes           TEXT,
  recorded_by     TEXT REFERENCES employees(id) ON DELETE SET NULL,
  transaction_date TEXT NOT NULL,
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE: feed_distribution (cow/shed-wise daily feed log)
-- ============================================================
CREATE TABLE IF NOT EXISTS feed_distribution (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  feed_item_id    TEXT NOT NULL REFERENCES feed_items(id) ON DELETE RESTRICT,
  entity_type     TEXT NOT NULL DEFAULT 'cow'
                    CHECK (entity_type IN ('cow', 'calf', 'shed')),
  entity_id       TEXT NOT NULL,  -- cow.id / calf.id / shed name
  distribution_date TEXT NOT NULL,
  session         TEXT DEFAULT 'morning'
                    CHECK (session IN ('morning', 'afternoon', 'evening', 'full_day')),
  quantity        REAL NOT NULL CHECK (quantity > 0),
  distributed_by  TEXT REFERENCES employees(id) ON DELETE SET NULL,
  notes           TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE: cleaning_tasks (recurring schedule definitions)
-- ============================================================
CREATE TABLE IF NOT EXISTS cleaning_tasks (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  title           TEXT NOT NULL,
  task_type       TEXT NOT NULL DEFAULT 'shed_cleaning'
                    CHECK (task_type IN ('cow_washing', 'cow_bathing', 'shed_cleaning',
                                         'floor_washing', 'drainage', 'feeding_area',
                                         'water_trough', 'calf_area', 'disinfection',
                                         'waste_removal', 'equipment_cleaning', 'other')),
  entity_type     TEXT CHECK (entity_type IN ('cow', 'calf', 'shed', 'area', 'equipment')),
  entity_id       TEXT,
  entity_label    TEXT,
  recurrence      TEXT NOT NULL DEFAULT 'daily'
                    CHECK (recurrence IN ('morning', 'evening', 'daily', 'weekly',
                                          'monthly', 'one_time')),
  scheduled_time  TEXT,
  assigned_to     TEXT REFERENCES employees(id) ON DELETE SET NULL,
  is_active       INTEGER NOT NULL DEFAULT 1,
  notes           TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE: cleaning_logs (actual completion records)
-- ============================================================
CREATE TABLE IF NOT EXISTS cleaning_logs (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  task_id         TEXT REFERENCES cleaning_tasks(id) ON DELETE SET NULL,
  task_type       TEXT NOT NULL,
  entity_type     TEXT,
  entity_id       TEXT,
  entity_label    TEXT,
  log_date        TEXT NOT NULL,
  scheduled_time  TEXT,
  actual_start    TEXT,
  actual_finish   TEXT,
  worker_id       TEXT REFERENCES employees(id) ON DELETE SET NULL,
  materials_used  TEXT NOT NULL DEFAULT '[]',
  status          TEXT NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending', 'in_progress', 'completed',
                                      'skipped', 'overdue')),
  verified_by     TEXT REFERENCES employees(id) ON DELETE SET NULL,
  verified_at     TEXT,
  photos          TEXT NOT NULL DEFAULT '[]',
  notes           TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE: dung_collections (daily dung/manure records)
-- ============================================================
CREATE TABLE IF NOT EXISTS dung_collections (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  collection_date TEXT NOT NULL,
  collection_time TEXT,
  source_type     TEXT NOT NULL DEFAULT 'shed'
                    CHECK (source_type IN ('cow', 'calf', 'shed', 'area')),
  source_id       TEXT,
  source_label    TEXT,
  quantity        REAL NOT NULL CHECK (quantity > 0),
  unit            TEXT NOT NULL DEFAULT 'kg'
                    CHECK (unit IN ('kg', 'tonne', 'bags', 'loads', 'trolley')),
  worker_id       TEXT REFERENCES employees(id) ON DELETE SET NULL,
  storage_location TEXT,
  processing_type TEXT DEFAULT 'raw'
                    CHECK (processing_type IN ('raw', 'composted', 'biogas', 'sold', 'disposed')),
  notes           TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE: dung_sales (revenue from manure sales)
-- ============================================================
CREATE TABLE IF NOT EXISTS dung_sales (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  sale_date       TEXT NOT NULL,
  customer_id     TEXT REFERENCES customers(id) ON DELETE SET NULL,
  customer_name   TEXT,
  quantity        REAL NOT NULL CHECK (quantity > 0),
  unit            TEXT NOT NULL DEFAULT 'tonne',
  rate_per_unit   REAL NOT NULL DEFAULT 0,
  total_amount    REAL NOT NULL DEFAULT 0,
  amount_received REAL NOT NULL DEFAULT 0,
  payment_date    TEXT,
  notes           TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE: water_facility_logs
-- ============================================================
CREATE TABLE IF NOT EXISTS water_facility_logs (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  log_date        TEXT NOT NULL,
  log_type        TEXT NOT NULL DEFAULT 'check'
                    CHECK (log_type IN ('check', 'cleaning', 'maintenance', 'issue', 'repair')),
  location        TEXT,
  description     TEXT NOT NULL,
  worker_id       TEXT REFERENCES employees(id) ON DELETE SET NULL,
  status          TEXT NOT NULL DEFAULT 'open'
                    CHECK (status IN ('open', 'resolved', 'ongoing')),
  cost            REAL DEFAULT 0,
  notes           TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- Indexes for performance
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_calves_company     ON calves(company_id);
CREATE INDEX IF NOT EXISTS idx_calves_mother      ON calves(mother_id);
CREATE INDEX IF NOT EXISTS idx_calf_weights_calf  ON calf_weights(calf_id);
CREATE INDEX IF NOT EXISTS idx_calf_feed_calf     ON calf_milk_feeding(calf_id, feed_date);
CREATE INDEX IF NOT EXISTS idx_med_items_company  ON medicine_items(company_id);
CREATE INDEX IF NOT EXISTS idx_med_batches_med    ON medicine_batches(medicine_id, expiry_date);
CREATE INDEX IF NOT EXISTS idx_prescriptions_ent  ON prescriptions(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_med_admin_entity   ON medicine_administrations(entity_type, entity_id, admin_date);
CREATE INDEX IF NOT EXISTS idx_feed_items_company ON feed_items(company_id);
CREATE INDEX IF NOT EXISTS idx_feed_tx_item       ON feed_transactions(feed_item_id, transaction_date);
CREATE INDEX IF NOT EXISTS idx_feed_dist_entity   ON feed_distribution(entity_type, entity_id, distribution_date);
CREATE INDEX IF NOT EXISTS idx_cleaning_logs_date ON cleaning_logs(company_id, log_date);
CREATE INDEX IF NOT EXISTS idx_dung_date          ON dung_collections(company_id, collection_date);
