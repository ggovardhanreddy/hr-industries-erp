-- 0011: private photo storage metadata (R2) + complete medicine master fields.
-- Additive and idempotent: no drops, no data changes. ALTERs are applied one by one by scripts/d1-migrate.py.

CREATE TABLE IF NOT EXISTS entity_photos (
  id            TEXT NOT NULL PRIMARY KEY,
  company_id    TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  entity_type   TEXT NOT NULL CHECK (entity_type IN ('cow', 'calf', 'medicine')),
  entity_id     TEXT NOT NULL,
  r2_key        TEXT NOT NULL,
  content_type  TEXT NOT NULL,
  size_bytes    INTEGER NOT NULL,
  original_name TEXT,
  is_primary    INTEGER NOT NULL DEFAULT 0,
  uploaded_by   TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  archived_at   TEXT,
  archived_by   TEXT REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_entity_photos_entity ON entity_photos(company_id, entity_type, entity_id);

ALTER TABLE medicine_items ADD COLUMN IF NOT EXISTS brand_name TEXT;
ALTER TABLE medicine_items ADD COLUMN IF NOT EXISTS photo_url TEXT;
ALTER TABLE medicine_items ADD COLUMN IF NOT EXISTS medicine_type TEXT;
ALTER TABLE medicine_items ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE medicine_items ADD COLUMN IF NOT EXISTS supplier_id TEXT;
ALTER TABLE medicine_items ADD COLUMN IF NOT EXISTS dosage_form TEXT;
ALTER TABLE medicine_items ADD COLUMN IF NOT EXISTS strength TEXT;
ALTER TABLE medicine_items ADD COLUMN IF NOT EXISTS administration_method TEXT;
ALTER TABLE medicine_items ADD COLUMN IF NOT EXISTS requires_prescription INTEGER NOT NULL DEFAULT 0;
ALTER TABLE medicine_items ADD COLUMN IF NOT EXISTS withdrawal_milk_days INTEGER;
ALTER TABLE medicine_items ADD COLUMN IF NOT EXISTS withdrawal_meat_days INTEGER;
ALTER TABLE medicine_items ADD COLUMN IF NOT EXISTS target_stock REAL;
ALTER TABLE medicine_items ADD COLUMN IF NOT EXISTS storage_location TEXT;
