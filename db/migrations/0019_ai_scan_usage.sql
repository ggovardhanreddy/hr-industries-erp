-- 0019: settings and usage log for the optional AI label-interpretation assist.
-- Additive only. Stores no image data and no label text, only counts and status.
CREATE TABLE IF NOT EXISTS ai_settings (
  company_id  TEXT PRIMARY KEY,
  ai_enabled  INTEGER NOT NULL DEFAULT 0 CHECK (ai_enabled IN (0,1)),
  daily_limit INTEGER NOT NULL DEFAULT 20 CHECK (daily_limit >= 0 AND daily_limit <= 1000),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS ai_usage_log (
  id          TEXT PRIMARY KEY,
  company_id  TEXT NOT NULL,
  feature     TEXT NOT NULL,
  status      TEXT NOT NULL CHECK (status IN ('ok','error','quota','disabled','unavailable')),
  model       TEXT,
  input_chars INTEGER NOT NULL DEFAULT 0,
  admin_name  TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_ai_usage_company_day ON ai_usage_log(company_id, created_at);
