-- 0012: Administrator authentication, sessions, login throttling, audit trail,
-- and archive metadata for cows. ADDITIVE ONLY: no existing table is altered
-- destructively and no rows are modified. Admin accounts are NOT created here;
-- they are provisioned out-of-band by scripts/provision-admins.mjs so that no
-- password or hash is ever committed to the repository.

CREATE TABLE IF NOT EXISTS admin_users (
  id                   TEXT NOT NULL PRIMARY KEY,
  username             TEXT NOT NULL UNIQUE COLLATE NOCASE,
  display_name         TEXT NOT NULL,
  password_hash        TEXT NOT NULL,
  must_change_password INTEGER NOT NULL DEFAULT 1,
  failed_attempts      INTEGER NOT NULL DEFAULT 0,
  locked_until         TEXT,
  last_login_at        TEXT,
  is_active            INTEGER NOT NULL DEFAULT 1,
  created_at           TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at           TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Only the SHA-256 of the session token is stored, never the token itself.
CREATE TABLE IF NOT EXISTS admin_sessions (
  id          TEXT NOT NULL PRIMARY KEY,
  token_hash  TEXT NOT NULL UNIQUE,
  admin_id    TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  csrf_token  TEXT NOT NULL,
  ip_address  TEXT,
  user_agent  TEXT,
  client_type TEXT NOT NULL DEFAULT 'web',
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at  TEXT NOT NULL,
  revoked_at  TEXT
);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_admin ON admin_sessions(admin_id);

CREATE TABLE IF NOT EXISTS admin_login_attempts (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  username   TEXT,
  ip_address TEXT,
  success    INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_login_attempts_ip   ON admin_login_attempts(ip_address, created_at);
CREATE INDEX IF NOT EXISTS idx_login_attempts_user ON admin_login_attempts(username, created_at);

-- Append-only audit trail of every attempted/performed mutation and every login event.
CREATE TABLE IF NOT EXISTS admin_audit_log (
  id           TEXT NOT NULL PRIMARY KEY,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),   -- UTC; rendered as Asia/Kolkata in the UI
  admin_id     TEXT,
  username     TEXT,
  action       TEXT NOT NULL,
  module       TEXT,
  record_id    TEXT,
  method       TEXT,
  path         TEXT,
  http_status  INTEGER,
  success      INTEGER NOT NULL DEFAULT 1,
  ip_address   TEXT,
  session_id   TEXT,
  old_data     TEXT,
  new_data     TEXT
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON admin_audit_log(created_at);
CREATE INDEX IF NOT EXISTS idx_audit_module  ON admin_audit_log(module, record_id);

-- Archive metadata for cows (deleted_at already exists and is the archive marker).
ALTER TABLE cows ADD COLUMN IF NOT EXISTS archived_by TEXT;
ALTER TABLE cows ADD COLUMN IF NOT EXISTS archive_reason TEXT;
