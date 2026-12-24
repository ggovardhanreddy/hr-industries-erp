-- ============================================================
-- Migration 0006: Update all user passwords to PASSWORD_REMOVED
-- Unconditional UPDATE — replaces whatever hash is currently stored
-- ============================================================

UPDATE users SET password_hash = 'HASH_REMOVED', updated_at = datetime('now') WHERE id = 'user-hemanth-001';
UPDATE users SET password_hash = 'HASH_REMOVED', updated_at = datetime('now') WHERE id = 'user-lohitha-002';
UPDATE users SET password_hash = 'HASH_REMOVED', updated_at = datetime('now') WHERE id = 'user-govardhan-003';
