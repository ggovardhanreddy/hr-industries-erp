-- ============================================================
-- HR Industries ERP — D1 SQLite Seed Data
-- Migration 0002: Company, Users, Partners & Chart of Accounts
-- ============================================================
-- NOTE: Password hashes use placeholder 'CHANGE_ME'.
--       Run the setup script to generate real PBKDF2 hashes:
--         cd workers/api && node scripts/set-passwords.js
-- ============================================================

PRAGMA foreign_keys = ON;

-- ============================================================
-- COMPANY
-- ============================================================
INSERT OR IGNORE INTO companies (
  id, name, legal_name, registration_no, gst_number,
  city, state, country, currency, timezone, settings,
  created_at, updated_at
) VALUES (
  'comp-hrind-001',
  'HR Industries',
  'HR Industries Pvt Ltd',
  NULL,
  NULL,
  'Hyderabad',
  'Telangana',
  'India',
  'INR',
  'Asia/Kolkata',
  '{"financial_year_start":4,"require_dual_approval":true,"industries":["dairy","poultry","paper"]}',
  datetime('now'),
  datetime('now')
);

-- ============================================================
-- USERS
-- ============================================================
-- Passwords are NOT seeded here. Set them after deployment via:
--   POST /api/v1/auth/change-password  or  Cloudflare D1 console
INSERT OR IGNORE INTO users (id, email, password_hash, full_name, created_at, updated_at)
VALUES
  ('user-hemanth-001',   'hemanth@hrgroups.com',   'CHANGE_ME', 'Hemanth Reddy',   datetime('now'), datetime('now')),
  ('user-lohitha-002',   'lohitha@hrgroups.com',   'CHANGE_ME', 'Lohitha K',        datetime('now'), datetime('now')),
  ('user-govardhan-003', 'govardhan@hrgroups.com', 'CHANGE_ME', 'Govardhan Reddy', datetime('now'), datetime('now'));

-- ============================================================
-- PARTNERS
-- ============================================================
INSERT OR IGNORE INTO partners (
  id, company_id, user_id, name, email, role,
  capital_share, permissions, status, joined_at, created_at, updated_at
) VALUES
  (
    'partner-hemanth-001', 'comp-hrind-001', 'user-hemanth-001',
    'Hemanth Reddy', 'hemanth@hrgroups.com', 'owner',
    50.0,
    '["*"]',
    'active', datetime('now'), datetime('now'), datetime('now')
  ),
  (
    'partner-lohitha-002', 'comp-hrind-001', 'user-lohitha-002',
    'Lohitha K', 'lohitha@hrgroups.com', 'partner',
    25.0,
    '["dairy.read","dairy.write","poultry.read","poultry.write","finance.read","tasks.read","tasks.write"]',
    'active', datetime('now'), datetime('now'), datetime('now')
  ),
  (
    'partner-govardhan-003', 'comp-hrind-001', 'user-govardhan-003',
    'Govardhan Reddy', 'govardhan@hrgroups.com', 'partner',
    25.0,
    '["paper.read","paper.write","finance.read","inventory.read","inventory.write","tasks.read","tasks.write"]',
    'active', datetime('now'), datetime('now'), datetime('now')
  );

-- ============================================================
-- CHART OF ACCOUNTS  (63 accounts)
-- ============================================================

-- ── ASSETS (1xxx) ─────────────────────────────────────────────────────────────

INSERT OR IGNORE INTO accounts (id, company_id, code, name, account_type, industry, is_cash, is_bank, is_receivable, is_payable, created_at, updated_at)
VALUES
  -- Current Assets
  (lower(hex(randomblob(16))), 'comp-hrind-001', '1000', 'Current Assets',          'asset', 'shared',  0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '1010', 'Cash in Hand',             'asset', 'shared',  1, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '1020', 'Petty Cash',               'asset', 'shared',  1, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '1030', 'Bank Account – Primary',   'asset', 'shared',  0, 1, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '1040', 'Bank Account – Secondary', 'asset', 'shared',  0, 1, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '1100', 'Accounts Receivable',      'asset', 'shared',  0, 0, 1, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '1110', 'Milk Sales Receivable',    'asset', 'dairy',   0, 0, 1, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '1120', 'Egg Sales Receivable',     'asset', 'poultry', 0, 0, 1, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '1130', 'Paper Sales Receivable',   'asset', 'paper',   0, 0, 1, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '1200', 'Inventory – Dairy',        'asset', 'dairy',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '1210', 'Grass & Feed Stock',       'asset', 'dairy',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '1220', 'Dairy Medicines Stock',    'asset', 'dairy',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '1300', 'Inventory – Poultry',      'asset', 'poultry', 0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '1310', 'Poultry Feed Stock',       'asset', 'poultry', 0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '1320', 'Poultry Vaccines Stock',   'asset', 'poultry', 0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '1400', 'Inventory – Paper',        'asset', 'paper',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '1410', 'Raw Materials Stock',      'asset', 'paper',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '1420', 'Finished Goods Stock',     'asset', 'paper',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '1430', 'Spare Parts Stock',        'asset', 'paper',   0, 0, 0, 0, datetime('now'), datetime('now')),
  -- Fixed Assets
  (lower(hex(randomblob(16))), 'comp-hrind-001', '1500', 'Fixed Assets',             'asset', 'shared',  0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '1510', 'Livestock – Cows',         'asset', 'dairy',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '1520', 'Poultry Birds',            'asset', 'poultry', 0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '1530', 'Paper Machines',           'asset', 'paper',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '1540', 'Buildings & Land',         'asset', 'shared',  0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '1550', 'Vehicles',                 'asset', 'shared',  0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '1560', 'Accumulated Depreciation', 'asset', 'shared',  0, 0, 0, 0, datetime('now'), datetime('now'));

-- ── LIABILITIES (2xxx) ────────────────────────────────────────────────────────

INSERT OR IGNORE INTO accounts (id, company_id, code, name, account_type, industry, is_cash, is_bank, is_receivable, is_payable, created_at, updated_at)
VALUES
  (lower(hex(randomblob(16))), 'comp-hrind-001', '2000', 'Current Liabilities',         'liability', 'shared',  0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '2010', 'Accounts Payable',            'liability', 'shared',  0, 0, 0, 1, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '2020', 'Payable – Feed Suppliers',    'liability', 'dairy',   0, 0, 0, 1, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '2030', 'Payable – Poultry Suppliers', 'liability', 'poultry', 0, 0, 0, 1, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '2040', 'Payable – Paper Suppliers',   'liability', 'paper',   0, 0, 0, 1, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '2050', 'Salary Payable',              'liability', 'shared',  0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '2060', 'GST Payable',                 'liability', 'shared',  0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '2070', 'Advances Received',           'liability', 'shared',  0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '2100', 'Long-Term Liabilities',       'liability', 'shared',  0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '2110', 'Bank Loans',                  'liability', 'shared',  0, 0, 0, 0, datetime('now'), datetime('now'));

-- ── EQUITY (3xxx) ──────────────────────────────────────────────────────────────

INSERT OR IGNORE INTO accounts (id, company_id, code, name, account_type, industry, is_cash, is_bank, is_receivable, is_payable, created_at, updated_at)
VALUES
  (lower(hex(randomblob(16))), 'comp-hrind-001', '3000', 'Partners'' Equity',         'equity', 'shared', 0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '3010', 'Partner Capital – Common',  'equity', 'shared', 0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '3020', 'Partner Drawing – Common',  'equity', 'shared', 0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '3030', 'Retained Earnings',         'equity', 'shared', 0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '3040', 'Current Year Profit/Loss',  'equity', 'shared', 0, 0, 0, 0, datetime('now'), datetime('now'));

-- ── REVENUE (4xxx) ────────────────────────────────────────────────────────────

INSERT OR IGNORE INTO accounts (id, company_id, code, name, account_type, industry, is_cash, is_bank, is_receivable, is_payable, created_at, updated_at)
VALUES
  -- Dairy Revenue
  (lower(hex(randomblob(16))), 'comp-hrind-001', '4000', 'Revenue – Dairy',         'revenue', 'dairy',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '4010', 'Milk Sales',              'revenue', 'dairy',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '4020', 'Calf Sales',              'revenue', 'dairy',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '4030', 'Dung Sales',              'revenue', 'dairy',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '4040', 'Other Dairy Income',      'revenue', 'dairy',   0, 0, 0, 0, datetime('now'), datetime('now')),
  -- Poultry Revenue
  (lower(hex(randomblob(16))), 'comp-hrind-001', '4100', 'Revenue – Poultry',       'revenue', 'poultry', 0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '4110', 'Egg Sales',               'revenue', 'poultry', 0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '4120', 'Bird Sales',              'revenue', 'poultry', 0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '4130', 'Other Poultry Income',    'revenue', 'poultry', 0, 0, 0, 0, datetime('now'), datetime('now')),
  -- Paper Revenue
  (lower(hex(randomblob(16))), 'comp-hrind-001', '4200', 'Revenue – Paper',         'revenue', 'paper',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '4210', 'Paper Sales',             'revenue', 'paper',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '4220', 'Scrap Sales',             'revenue', 'paper',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '4230', 'Other Paper Income',      'revenue', 'paper',   0, 0, 0, 0, datetime('now'), datetime('now'));

-- ── EXPENSES (5xxx) ───────────────────────────────────────────────────────────

INSERT OR IGNORE INTO accounts (id, company_id, code, name, account_type, industry, is_cash, is_bank, is_receivable, is_payable, created_at, updated_at)
VALUES
  -- Dairy Expenses
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5000', 'Expenses – Dairy',           'expense', 'dairy',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5010', 'Grass Purchase',             'expense', 'dairy',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5020', 'Cattle Feed',                'expense', 'dairy',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5030', 'Veterinary Expenses',        'expense', 'dairy',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5040', 'Dairy Medicines',            'expense', 'dairy',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5050', 'Cow Purchase',               'expense', 'dairy',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5060', 'Dairy Labour / Salaries',    'expense', 'dairy',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5070', 'Dairy Electricity',          'expense', 'dairy',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5080', 'Dairy Transport',            'expense', 'dairy',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5090', 'Dairy Maintenance',          'expense', 'dairy',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5099', 'Other Dairy Expenses',       'expense', 'dairy',   0, 0, 0, 0, datetime('now'), datetime('now')),
  -- Poultry Expenses
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5100', 'Expenses – Poultry',         'expense', 'poultry', 0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5110', 'Poultry Feed',               'expense', 'poultry', 0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5120', 'Poultry Medicines',          'expense', 'poultry', 0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5130', 'Poultry Vaccines',           'expense', 'poultry', 0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5140', 'Bird Purchase',              'expense', 'poultry', 0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5150', 'Poultry Labour / Salaries',  'expense', 'poultry', 0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5160', 'Poultry Electricity',        'expense', 'poultry', 0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5170', 'Poultry Transport',          'expense', 'poultry', 0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5199', 'Other Poultry Expenses',     'expense', 'poultry', 0, 0, 0, 0, datetime('now'), datetime('now')),
  -- Paper Expenses
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5200', 'Expenses – Paper',           'expense', 'paper',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5210', 'Raw Materials',              'expense', 'paper',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5220', 'Chemicals',                  'expense', 'paper',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5230', 'Paper Labour / Salaries',    'expense', 'paper',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5240', 'Paper Electricity',          'expense', 'paper',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5250', 'Machine Maintenance',        'expense', 'paper',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5260', 'Spare Parts',                'expense', 'paper',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5270', 'Paper Transport',            'expense', 'paper',   0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5299', 'Other Paper Expenses',       'expense', 'paper',   0, 0, 0, 0, datetime('now'), datetime('now')),
  -- Shared Expenses
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5900', 'Shared Expenses',            'expense', 'shared',  0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5910', 'Office Expenses',            'expense', 'shared',  0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5920', 'Bank Charges',               'expense', 'shared',  0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5930', 'Depreciation',               'expense', 'shared',  0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5940', 'Interest Expense',           'expense', 'shared',  0, 0, 0, 0, datetime('now'), datetime('now')),
  (lower(hex(randomblob(16))), 'comp-hrind-001', '5950', 'Miscellaneous Expenses',     'expense', 'shared',  0, 0, 0, 0, datetime('now'), datetime('now'));

-- ============================================================
-- Accounts count summary:
--   Assets    1000-1560 = 26
--   Liabilities 2000-2110 = 10
--   Equity    3000-3040 =  5
--   Revenue   4000-4230 = 13
--   Expenses  5000-5950 = 29 (11+9+9+6 shared=6 → actual 29 above)
--   TOTAL = 63 accounts
-- ============================================================
