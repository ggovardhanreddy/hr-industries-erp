-- 0017: document archive + replacement history (additive). Stored files are never deleted.
ALTER TABLE documents ADD COLUMN IF NOT EXISTS archived_at TEXT;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS archived_by TEXT;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1;
CREATE TABLE IF NOT EXISTS document_versions (
  id           TEXT PRIMARY KEY,
  document_id  TEXT NOT NULL,
  version      INTEGER NOT NULL,
  storage_path TEXT NOT NULL,
  file_name    TEXT NOT NULL,
  mime_type    TEXT,
  file_size    INTEGER,
  replaced_by  TEXT,
  replaced_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_doc_versions_doc ON document_versions(document_id, version);
