-- ============================================================
-- HR Industries ERP — D1 SQLite Schema
-- Migration 0009: Cow Journal, Ear-Tag History, Daily Closing,
--                 Withholding Periods, Medicine Purchase Workflow
-- ============================================================

PRAGMA foreign_keys = ON;

-- ============================================================
-- TABLE: ear_tag_history
-- Records every ear-tag assignment / replacement
-- ============================================================
CREATE TABLE IF NOT EXISTS ear_tag_history (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  entity_type     TEXT NOT NULL DEFAULT 'cow' CHECK (entity_type IN ('cow', 'calf')),
  entity_id       TEXT NOT NULL,
  ear_tag         TEXT NOT NULL,
  assigned_date   TEXT NOT NULL,
  retired_date    TEXT,
  reason          TEXT,          -- e.g. 'tag_lost', 'tag_replaced', 'initial_assignment'
  recorded_by     TEXT REFERENCES employees(id) ON DELETE SET NULL,
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Add ear_tag column to calves if not exists
ALTER TABLE calves ADD COLUMN IF NOT EXISTS ear_tag TEXT;

-- ============================================================
-- TABLE: cow_journal
-- Chat-style journal per cow/calf
-- ============================================================
CREATE TABLE IF NOT EXISTS cow_journal (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  entity_type     TEXT NOT NULL DEFAULT 'cow' CHECK (entity_type IN ('cow', 'calf')),
  entity_id       TEXT NOT NULL,
  parent_id       TEXT REFERENCES cow_journal(id) ON DELETE CASCADE,  -- for replies
  entry_type      TEXT NOT NULL DEFAULT 'note'
                    CHECK (entry_type IN ('note', 'observation', 'instruction',
                                          'reminder', 'system', 'converted')),
  content         TEXT NOT NULL,
  attachments     TEXT NOT NULL DEFAULT '[]',  -- JSON: [{ type, url, name, size }]
  is_pinned       INTEGER NOT NULL DEFAULT 0,
  is_edited       INTEGER NOT NULL DEFAULT 0,
  edit_history    TEXT NOT NULL DEFAULT '[]',  -- JSON: [{ content, edited_at, edited_by }]
  linked_record_type TEXT,  -- 'health_observation', 'task', 'medicine_schedule', etc.
  linked_record_id   TEXT,
  follow_up_date  TEXT,
  follow_up_done  INTEGER NOT NULL DEFAULT 0,
  visibility      TEXT NOT NULL DEFAULT 'all'
                    CHECK (visibility IN ('all', 'managers', 'owner')),
  created_by      TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_by_name TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at      TEXT   -- soft delete
);

-- ============================================================
-- TABLE: milk_withholding
-- Tracks withholding periods — milk not saleable during treatment
-- ============================================================
CREATE TABLE IF NOT EXISTS milk_withholding (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  cow_id          TEXT NOT NULL REFERENCES cows(id) ON DELETE RESTRICT,
  prescription_id TEXT REFERENCES prescriptions(id) ON DELETE SET NULL,
  medicine_id     TEXT REFERENCES medicine_items(id) ON DELETE SET NULL,
  medicine_name   TEXT NOT NULL,
  withholding_days INTEGER NOT NULL DEFAULT 0,
  start_date      TEXT NOT NULL,
  release_date    TEXT NOT NULL,  -- calculated: start_date + withholding_days
  actual_release_date TEXT,       -- set when vet explicitly clears the cow
  released_by     TEXT REFERENCES employees(id) ON DELETE SET NULL,
  status          TEXT NOT NULL DEFAULT 'active'
                    CHECK (status IN ('active', 'released', 'expired')),
  notes           TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Add withholding_active flag to cows for fast queries
ALTER TABLE cows ADD COLUMN IF NOT EXISTS withholding_active INTEGER NOT NULL DEFAULT 0;
-- Mark milk_records with withholding status
ALTER TABLE milk_records ADD COLUMN IF NOT EXISTS is_saleable INTEGER NOT NULL DEFAULT 1;
ALTER TABLE milk_records ADD COLUMN IF NOT EXISTS withholding_id TEXT REFERENCES milk_withholding(id) ON DELETE SET NULL;

-- ============================================================
-- TABLE: daily_farm_closing
-- Daily reconciliation before marking a day complete
-- ============================================================
CREATE TABLE IF NOT EXISTS daily_farm_closing (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  closing_date    TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'open'
                    CHECK (status IN ('open', 'reviewed', 'closed', 'reopened')),
  milk_complete   INTEGER NOT NULL DEFAULT 0,
  feed_complete   INTEGER NOT NULL DEFAULT 0,
  medicine_complete INTEGER NOT NULL DEFAULT 0,
  health_complete INTEGER NOT NULL DEFAULT 0,
  cleaning_complete INTEGER NOT NULL DEFAULT 0,
  dung_complete   INTEGER NOT NULL DEFAULT 0,
  worker_complete INTEGER NOT NULL DEFAULT 0,
  stock_complete  INTEGER NOT NULL DEFAULT 0,
  missing_items   TEXT NOT NULL DEFAULT '[]',  -- JSON list of missing entries
  reviewed_by     TEXT REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at     TEXT,
  closed_by       TEXT REFERENCES users(id) ON DELETE SET NULL,
  closed_at       TEXT,
  reopened_by     TEXT REFERENCES users(id) ON DELETE SET NULL,
  reopened_reason TEXT,
  notes           TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(company_id, closing_date)
);

-- ============================================================
-- TABLE: purchase_requests
-- Internal purchase requirement before formal PO
-- ============================================================
CREATE TABLE IF NOT EXISTS purchase_requests (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  pr_number       TEXT NOT NULL,
  category        TEXT NOT NULL DEFAULT 'medicine'
                    CHECK (category IN ('medicine', 'feed', 'cleaning_material',
                                        'veterinary', 'equipment', 'tools',
                                        'spare_parts', 'other')),
  item_id         TEXT,  -- references medicine_items or feed_items or inventory_items
  item_name       TEXT NOT NULL,
  quantity_required REAL NOT NULL CHECK (quantity_required > 0),
  unit            TEXT NOT NULL,
  current_stock   REAL NOT NULL DEFAULT 0,
  min_stock       REAL NOT NULL DEFAULT 0,
  suggested_qty   REAL,
  priority        TEXT NOT NULL DEFAULT 'normal'
                    CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  requested_by    TEXT REFERENCES employees(id) ON DELETE SET NULL,
  status          TEXT NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending', 'approved', 'rejected',
                                      'ordered', 'received', 'cancelled')),
  approved_by     TEXT REFERENCES users(id) ON DELETE SET NULL,
  approved_at     TEXT,
  notes           TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(company_id, pr_number)
);

-- ============================================================
-- Indexes
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_ear_tag_entity   ON ear_tag_history(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_journal_entity   ON cow_journal(entity_type, entity_id, created_at);
CREATE INDEX IF NOT EXISTS idx_journal_parent   ON cow_journal(parent_id);
CREATE INDEX IF NOT EXISTS idx_journal_followup ON cow_journal(company_id, follow_up_date, follow_up_done);
CREATE INDEX IF NOT EXISTS idx_withholding_cow  ON milk_withholding(cow_id, status);
CREATE INDEX IF NOT EXISTS idx_withholding_date ON milk_withholding(company_id, release_date, status);
CREATE INDEX IF NOT EXISTS idx_closing_date     ON daily_farm_closing(company_id, closing_date);
CREATE INDEX IF NOT EXISTS idx_pr_number        ON purchase_requests(company_id, pr_number);
CREATE INDEX IF NOT EXISTS idx_pr_status        ON purchase_requests(company_id, status, created_at);
