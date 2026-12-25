-- ============================================================
-- HR Industries ERP — D1 SQLite Schema
-- Migration 0008: Health Monitoring, Medicine Schedules, Notification Engine
-- ============================================================

PRAGMA foreign_keys = ON;

-- ============================================================
-- TABLE: health_observations
-- Daily/event-based symptom observations (separate from vet examinations)
-- ============================================================
CREATE TABLE IF NOT EXISTS health_observations (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  entity_type     TEXT NOT NULL DEFAULT 'cow'
                    CHECK (entity_type IN ('cow', 'calf')),
  entity_id       TEXT NOT NULL,
  observation_date TEXT NOT NULL,
  observation_time TEXT,
  symptom         TEXT NOT NULL
                    CHECK (symptom IN (
                      'cough', 'nasal_discharge', 'fever', 'reduced_appetite',
                      'reduced_milk', 'weakness', 'dullness', 'diarrhoea',
                      'abnormal_behaviour', 'breathing_difficulty', 'wound',
                      'swelling', 'limping', 'eye_discharge', 'udder_issue',
                      'skin_issue', 'other'
                    )),
  symptom_label   TEXT,                -- custom label when symptom = 'other'
  severity        TEXT NOT NULL DEFAULT 'mild'
                    CHECK (severity IN ('mild', 'moderate', 'severe', 'critical')),
  duration_hours  REAL,                -- how long observed
  temperature_c   REAL,                -- measured temperature in Celsius
  measurements    TEXT DEFAULT '{}',   -- JSON: { resp_rate, heart_rate, weight_kg, ... }
  attachments     TEXT DEFAULT '[]',   -- JSON: [{ type, url, notes }]
  reported_by     TEXT REFERENCES employees(id) ON DELETE SET NULL,
  requires_vet    INTEGER NOT NULL DEFAULT 0,  -- 1 = urgent vet contact needed
  vet_notified    INTEGER NOT NULL DEFAULT 0,
  health_record_id TEXT REFERENCES cow_health_records(id) ON DELETE SET NULL,
  recovery_status TEXT DEFAULT 'ongoing'
                    CHECK (recovery_status IN ('ongoing', 'improving', 'recovered', 'worsened', 'unknown')),
  follow_up_date  TEXT,
  notes           TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE: medicine_schedules
-- Time-based dosing schedule generated from a prescription item
-- ============================================================
CREATE TABLE IF NOT EXISTS medicine_schedules (
  id                   TEXT NOT NULL PRIMARY KEY,
  company_id           TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  prescription_item_id TEXT REFERENCES prescription_items(id) ON DELETE RESTRICT,
  medicine_id          TEXT NOT NULL REFERENCES medicine_items(id) ON DELETE RESTRICT,
  entity_type          TEXT NOT NULL CHECK (entity_type IN ('cow', 'calf')),
  entity_id            TEXT NOT NULL,
  schedule_type        TEXT NOT NULL DEFAULT 'daily'
                         CHECK (schedule_type IN ('one_time', 'daily', 'twice_daily',
                                                   'thrice_daily', 'every_x_hours', 'custom')),
  times_per_day        INTEGER NOT NULL DEFAULT 1,
  scheduled_times      TEXT NOT NULL DEFAULT '["08:00"]',  -- JSON array of HH:MM times
  dose_amount          REAL NOT NULL,
  dose_unit            TEXT NOT NULL,
  route                TEXT,
  start_date           TEXT NOT NULL,
  end_date             TEXT,
  total_doses          INTEGER,
  doses_given          INTEGER NOT NULL DEFAULT 0,
  doses_missed         INTEGER NOT NULL DEFAULT 0,
  status               TEXT NOT NULL DEFAULT 'active'
                         CHECK (status IN ('active', 'completed', 'cancelled', 'paused')),
  instructions         TEXT,
  created_at           TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at           TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE: medicine_dose_log
-- Individual dose events (given / missed / delayed / skipped / cancelled)
-- ============================================================
CREATE TABLE IF NOT EXISTS medicine_dose_log (
  id                TEXT NOT NULL PRIMARY KEY,
  company_id        TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  schedule_id       TEXT NOT NULL REFERENCES medicine_schedules(id) ON DELETE RESTRICT,
  medicine_id       TEXT NOT NULL REFERENCES medicine_items(id) ON DELETE RESTRICT,
  entity_type       TEXT NOT NULL,
  entity_id         TEXT NOT NULL,
  scheduled_date    TEXT NOT NULL,
  scheduled_time    TEXT NOT NULL,
  status            TEXT NOT NULL DEFAULT 'pending'
                      CHECK (status IN ('pending', 'given', 'missed', 'delayed',
                                        'skipped', 'cancelled')),
  actual_datetime   TEXT,
  quantity_given    REAL,
  administered_by   TEXT REFERENCES employees(id) ON DELETE SET NULL,
  skip_reason       TEXT,
  stock_deducted    INTEGER NOT NULL DEFAULT 0,
  administration_id TEXT REFERENCES medicine_administrations(id) ON DELETE SET NULL,
  notes             TEXT,
  created_at        TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at        TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(schedule_id, scheduled_date, scheduled_time)
);

-- ============================================================
-- TABLE: notification_events
-- Canonical record of every schedulable notification
-- ============================================================
CREATE TABLE IF NOT EXISTS notification_events (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  event_type      TEXT NOT NULL
                    CHECK (event_type IN (
                      'medicine_due', 'medicine_missed', 'medicine_upcoming',
                      'treatment_ending', 'vet_followup', 'vaccination_due',
                      'deworming_due', 'health_check', 'health_alert_urgent',
                      'calving_expected', 'feed_low_stock', 'medicine_low_stock',
                      'medicine_expiry', 'cleaning_due', 'dung_collection',
                      'worker_task', 'breeding_followup', 'pregnancy_milestone'
                    )),
  entity_type     TEXT,
  entity_id       TEXT,
  entity_label    TEXT,
  title           TEXT NOT NULL,
  body            TEXT NOT NULL,
  priority        TEXT NOT NULL DEFAULT 'normal'
                    CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  scheduled_for   TEXT NOT NULL,         -- ISO timestamp when to send
  reference_id    TEXT,                  -- linked record (schedule_id, observation_id, etc)
  reference_type  TEXT,
  action_url      TEXT,
  idempotency_key TEXT NOT NULL UNIQUE,  -- prevents duplicate sends
  status          TEXT NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending', 'sent', 'failed', 'cancelled', 'expired')),
  sent_at         TEXT,
  retry_count     INTEGER NOT NULL DEFAULT 0,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE: notification_deliveries
-- Per-device delivery tracking
-- ============================================================
CREATE TABLE IF NOT EXISTS notification_deliveries (
  id              TEXT NOT NULL PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  event_id        TEXT NOT NULL REFERENCES notification_events(id) ON DELETE CASCADE,
  user_id         TEXT REFERENCES users(id) ON DELETE CASCADE,
  channel         TEXT NOT NULL
                    CHECK (channel IN ('in_app', 'web_push', 'fcm_android',
                                       'fcm_ios', 'email')),
  token_id        TEXT,                  -- references push_tokens.id
  status          TEXT NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending', 'sent', 'delivered', 'failed',
                                      'read', 'dismissed')),
  sent_at         TEXT,
  delivered_at    TEXT,
  read_at         TEXT,
  error_message   TEXT,
  retry_count     INTEGER NOT NULL DEFAULT 0,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE: push_tokens
-- Device tokens for push notifications
-- ============================================================
CREATE TABLE IF NOT EXISTS push_tokens (
  id          TEXT NOT NULL PRIMARY KEY,
  company_id  TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform    TEXT NOT NULL
                CHECK (platform IN ('web', 'android', 'ios')),
  token       TEXT NOT NULL,
  device_info TEXT DEFAULT '{}',         -- JSON: { device_name, os_version, app_version }
  is_active   INTEGER NOT NULL DEFAULT 1,
  last_seen   TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(user_id, platform, token)
);

-- ============================================================
-- TABLE: notification_preferences
-- Per-user channel and type preferences
-- ============================================================
CREATE TABLE IF NOT EXISTS notification_preferences (
  id          TEXT NOT NULL PRIMARY KEY,
  company_id  TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_type  TEXT NOT NULL,
  in_app      INTEGER NOT NULL DEFAULT 1,
  web_push    INTEGER NOT NULL DEFAULT 1,
  fcm         INTEGER NOT NULL DEFAULT 1,
  email       INTEGER NOT NULL DEFAULT 0,
  advance_minutes INTEGER NOT NULL DEFAULT 30,  -- how early to send reminder
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(user_id, event_type)
);

-- ============================================================
-- Extend notifications table with delivery-related fields
-- ============================================================
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS event_id TEXT REFERENCES notification_events(id) ON DELETE SET NULL;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS priority TEXT DEFAULT 'normal';
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS action_url TEXT;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS entity_type TEXT;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS entity_id TEXT;

-- ============================================================
-- Indexes
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_obs_entity     ON health_observations(entity_type, entity_id, observation_date);
CREATE INDEX IF NOT EXISTS idx_obs_severity   ON health_observations(company_id, severity, observation_date);
CREATE INDEX IF NOT EXISTS idx_obs_requires_vet ON health_observations(company_id, requires_vet, recovery_status);
CREATE INDEX IF NOT EXISTS idx_sched_entity   ON medicine_schedules(entity_type, entity_id, status);
CREATE INDEX IF NOT EXISTS idx_sched_dates    ON medicine_schedules(start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_dose_log_sched ON medicine_dose_log(schedule_id, scheduled_date, status);
CREATE INDEX IF NOT EXISTS idx_dose_log_pending ON medicine_dose_log(company_id, status, scheduled_date);
CREATE INDEX IF NOT EXISTS idx_notif_events_scheduled ON notification_events(status, scheduled_for);
CREATE INDEX IF NOT EXISTS idx_notif_events_key ON notification_events(idempotency_key);
CREATE INDEX IF NOT EXISTS idx_push_tokens_user ON push_tokens(user_id, platform, is_active);
CREATE INDEX IF NOT EXISTS idx_notif_deliveries_event ON notification_deliveries(event_id, status);
CREATE INDEX IF NOT EXISTS idx_notif_prefs_user ON notification_preferences(user_id);
