-- ============================================================
-- Migration 0006: Update all user passwords to HRGroups@2027
-- Unconditional UPDATE — replaces whatever hash is currently stored
-- ============================================================

UPDATE users SET password_hash = 'pbkdf2:100000:827b31c73c5cdcb536adcdd52e98f87a:549bd5f72369b78cbcb6e95907f46db40041002b405bad09d2e45918603653c3', updated_at = datetime('now') WHERE id = 'user-hemanth-001';
UPDATE users SET password_hash = 'pbkdf2:100000:f51121c606a6532c7861d0d0736b5b89:753aba84c5065aac32b92c2bad6b39197097c068ce2c6e8ca31ee6aaddd083c5', updated_at = datetime('now') WHERE id = 'user-lohitha-002';
UPDATE users SET password_hash = 'pbkdf2:100000:f227b5927d449c695fdd1de765f69f3a:b13dc2741c27795e7c6a116c0cb3bd97b8ad01a3df2e76d59f633c64273a4172', updated_at = datetime('now') WHERE id = 'user-govardhan-003';
