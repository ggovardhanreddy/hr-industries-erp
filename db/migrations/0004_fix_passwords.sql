-- ============================================================
-- HR Industries ERP — D1 SQLite
-- Migration 0004: Fix seed data with real PBKDF2 password hashes
-- Idempotent: uses INSERT OR IGNORE + UPDATE
-- Default password for all users: PASSWORD_REMOVED
-- ============================================================

PRAGMA foreign_keys = ON;

-- ============================================================
-- COMPANY (re-seed in case 0002 was not applied)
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
-- USERS — insert with real PBKDF2 hashes, or update CHANGE_ME
-- Password: PASSWORD_REMOVED
-- ============================================================
INSERT OR IGNORE INTO users (id, email, password_hash, full_name, created_at, updated_at)
VALUES
  ('user-hemanth-001',   'hemanth@hrgroups.com',   'HASH_REMOVED', 'Hemanth Reddy',   datetime('now'), datetime('now')),
  ('user-lohitha-002',   'lohitha@hrgroups.com',   'HASH_REMOVED', 'Lohitha K',        datetime('now'), datetime('now')),
  ('user-govardhan-003', 'govardhan@hrgroups.com', 'HASH_REMOVED', 'Govardhan Reddy', datetime('now'), datetime('now'));

-- If rows already exist with CHANGE_ME, update them
UPDATE users SET
  password_hash = 'HASH_REMOVED',
  updated_at = datetime('now')
WHERE id = 'user-hemanth-001' AND password_hash = 'CHANGE_ME';

UPDATE users SET
  password_hash = 'HASH_REMOVED',
  updated_at = datetime('now')
WHERE id = 'user-lohitha-002' AND password_hash = 'CHANGE_ME';

UPDATE users SET
  password_hash = 'HASH_REMOVED',
  updated_at = datetime('now')
WHERE id = 'user-govardhan-003' AND password_hash = 'CHANGE_ME';

-- ============================================================
-- PARTNERS (re-seed in case 0002 was not applied)
-- ============================================================
INSERT OR IGNORE INTO partners (
  id, company_id, user_id, name, email, role,
  capital_share, permissions, status, joined_at, created_at, updated_at
) VALUES
  (
    'partner-hemanth-001', 'comp-hrind-001', 'user-hemanth-001',
    'Hemanth Reddy', 'hemanth@hrgroups.com', 'admin',
    40.00,
    '{"manage_users":true,"manage_finance":true,"manage_dairy":true,"manage_poultry":true,"manage_paper":true,"approve_bills":true,"approve_payments":true}',
    'active', datetime('now'), datetime('now'), datetime('now')
  ),
  (
    'partner-lohitha-002', 'comp-hrind-001', 'user-lohitha-002',
    'Lohitha K', 'lohitha@hrgroups.com', 'partner',
    35.00,
    '{"manage_finance":true,"manage_dairy":true,"manage_poultry":true,"manage_paper":true,"approve_bills":true,"approve_payments":false}',
    'active', datetime('now'), datetime('now'), datetime('now')
  ),
  (
    'partner-govardhan-003', 'comp-hrind-001', 'user-govardhan-003',
    'Govardhan Reddy', 'govardhan@hrgroups.com', 'partner',
    25.00,
    '{"manage_finance":false,"manage_dairy":true,"manage_poultry":true,"manage_paper":false,"approve_bills":false,"approve_payments":false}',
    'active', datetime('now'), datetime('now'), datetime('now')
  );
