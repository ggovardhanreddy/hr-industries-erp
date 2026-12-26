-- 0020: feed stock tracked separately per shed. Additive only.
-- feed_items.current_stock stays the company total; feed_shed_stock splits it: HR, LR and NONE (not yet allocated).
CREATE TABLE IF NOT EXISTS feed_shed_stock (
  company_id   TEXT NOT NULL,
  feed_item_id TEXT NOT NULL REFERENCES feed_items(id) ON DELETE RESTRICT,
  shed         TEXT NOT NULL CHECK (shed IN ('HR','LR','NONE')),
  quantity     REAL NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  updated_at   TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (company_id, feed_item_id, shed)
);
CREATE TABLE IF NOT EXISTS feed_shed_transfers (
  id            TEXT PRIMARY KEY,
  company_id    TEXT NOT NULL,
  feed_item_id  TEXT NOT NULL REFERENCES feed_items(id) ON DELETE RESTRICT,
  from_shed     TEXT NOT NULL CHECK (from_shed IN ('HR','LR','NONE')),
  to_shed       TEXT NOT NULL CHECK (to_shed IN ('HR','LR')),
  quantity      REAL NOT NULL CHECK (quantity > 0),
  reason        TEXT,
  transfer_date TEXT NOT NULL,
  admin_name    TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
ALTER TABLE feed_transactions ADD COLUMN IF NOT EXISTS shed TEXT;
ALTER TABLE feed_distribution ADD COLUMN IF NOT EXISTS shed TEXT;
-- Existing stock has no shed yet: park it in NONE so totals still reconcile; transfer it to HR/LR from the Feed page.
INSERT OR IGNORE INTO feed_shed_stock (company_id, feed_item_id, shed, quantity)
  SELECT company_id, id, 'NONE', current_stock FROM feed_items WHERE current_stock > 0;
