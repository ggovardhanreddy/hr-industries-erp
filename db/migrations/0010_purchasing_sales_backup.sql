-- ============================================================
-- HR Industries ERP — D1 SQLite
-- Migration 0010: purchase orders, goods receipts, quotations,
--                 milk sales + receipts, backup log
-- All statements are idempotent (IF NOT EXISTS). No ALTER TABLE.
-- ============================================================

CREATE TABLE IF NOT EXISTS purchase_orders (
  id            TEXT NOT NULL PRIMARY KEY,
  company_id    TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  po_number     TEXT NOT NULL,
  supplier_id   TEXT NOT NULL REFERENCES suppliers(id) ON DELETE RESTRICT,
  status        TEXT NOT NULL DEFAULT 'pending_approval'
                  CHECK (status IN ('draft','pending_approval','approved','partially_received','received','cancelled')),
  order_date    TEXT NOT NULL,
  expected_date TEXT,
  subtotal      REAL NOT NULL DEFAULT 0,
  notes         TEXT,
  approved_by   TEXT REFERENCES users(id) ON DELETE SET NULL,
  approved_at   TEXT,
  created_by    TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(company_id, po_number)
);

CREATE TABLE IF NOT EXISTS purchase_order_lines (
  id                  TEXT NOT NULL PRIMARY KEY,
  company_id          TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  po_id               TEXT NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
  purchase_request_id TEXT REFERENCES purchase_requests(id) ON DELETE SET NULL,
  category            TEXT NOT NULL
                        CHECK (category IN ('medicine','feed','cleaning_material','veterinary','equipment','tools','spare_parts','other')),
  item_id             TEXT,
  item_name           TEXT NOT NULL,
  unit                TEXT NOT NULL,
  quantity_ordered    REAL NOT NULL CHECK (quantity_ordered > 0),
  quantity_received   REAL NOT NULL DEFAULT 0 CHECK (quantity_received >= 0),
  unit_cost           REAL NOT NULL DEFAULT 0 CHECK (unit_cost >= 0)
);

CREATE TABLE IF NOT EXISTS goods_receipts (
  id           TEXT NOT NULL PRIMARY KEY,
  company_id   TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  po_id        TEXT NOT NULL REFERENCES purchase_orders(id) ON DELETE RESTRICT,
  receipt_date TEXT NOT NULL,
  received_by  TEXT REFERENCES users(id) ON DELETE SET NULL,
  notes        TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS goods_receipt_lines (
  id            TEXT NOT NULL PRIMARY KEY,
  company_id    TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  receipt_id    TEXT NOT NULL REFERENCES goods_receipts(id) ON DELETE CASCADE,
  po_line_id    TEXT NOT NULL REFERENCES purchase_order_lines(id) ON DELETE RESTRICT,
  quantity      REAL NOT NULL CHECK (quantity > 0),
  batch_number  TEXT,
  expiry_date   TEXT
);

CREATE TABLE IF NOT EXISTS supplier_quotations (
  id                  TEXT NOT NULL PRIMARY KEY,
  company_id          TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  supplier_id         TEXT NOT NULL REFERENCES suppliers(id) ON DELETE RESTRICT,
  purchase_request_id TEXT REFERENCES purchase_requests(id) ON DELETE SET NULL,
  item_name           TEXT NOT NULL,
  unit                TEXT NOT NULL,
  quantity            REAL NOT NULL CHECK (quantity > 0),
  unit_price          REAL NOT NULL CHECK (unit_price >= 0),
  valid_until         TEXT,
  status              TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received','accepted','rejected','expired')),
  notes               TEXT,
  created_at          TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS milk_sales (
  id             TEXT NOT NULL PRIMARY KEY,
  company_id     TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  customer_id    TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  sale_date      TEXT NOT NULL,
  session        TEXT NOT NULL DEFAULT 'morning' CHECK (session IN ('morning','evening','other')),
  quantity_litres REAL NOT NULL CHECK (quantity_litres > 0),
  rate_per_litre REAL NOT NULL CHECK (rate_per_litre >= 0),
  total_amount   REAL NOT NULL CHECK (total_amount >= 0),
  status         TEXT NOT NULL DEFAULT 'dispatched' CHECK (status IN ('dispatched','cancelled')),
  notes          TEXT,
  created_by     TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS milk_sale_receipts (
  id            TEXT NOT NULL PRIMARY KEY,
  company_id    TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  sale_id       TEXT NOT NULL REFERENCES milk_sales(id) ON DELETE RESTRICT,
  amount        REAL NOT NULL CHECK (amount > 0),
  received_date TEXT NOT NULL,
  method        TEXT NOT NULL DEFAULT 'cash' CHECK (method IN ('cash','bank','upi','other')),
  notes         TEXT,
  created_by    TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS backup_log (
  id          TEXT NOT NULL PRIMARY KEY,
  company_id  TEXT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  r2_key      TEXT NOT NULL,
  tables_json TEXT NOT NULL DEFAULT '{}',
  bytes       INTEGER NOT NULL DEFAULT 0,
  status      TEXT NOT NULL DEFAULT 'written' CHECK (status IN ('written','verified','failed')),
  error       TEXT,
  created_by  TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  verified_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_po_status       ON purchase_orders(company_id, status, order_date);
CREATE INDEX IF NOT EXISTS idx_po_lines_po     ON purchase_order_lines(po_id);
CREATE INDEX IF NOT EXISTS idx_gr_po           ON goods_receipts(po_id);
CREATE INDEX IF NOT EXISTS idx_quote_supplier  ON supplier_quotations(supplier_id);
CREATE INDEX IF NOT EXISTS idx_milk_sales_date ON milk_sales(company_id, sale_date);
CREATE INDEX IF NOT EXISTS idx_milk_sales_cust ON milk_sales(customer_id);
CREATE INDEX IF NOT EXISTS idx_sale_receipts   ON milk_sale_receipts(sale_id);
