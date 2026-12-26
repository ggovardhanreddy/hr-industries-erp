import { Hono } from 'hono';
import { type Env, generateId, now } from '../lib/db';
import { authMiddleware } from '../middleware/auth';

/**
 * Private document storage. Files live in the private R2 bucket and are only served through this API
 * (administrator session required: /documents is a private prefix). Nothing is ever deleted from storage:
 * "delete" archives the record, and "replace" keeps the previous file as an earlier version.
 */
const documents = new Hono<Env>();
documents.use('*', authMiddleware);

const MAX_BYTES = 10 * 1024 * 1024;
const TYPES: Record<string, string> = {
  'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif',
  'text/plain': 'txt', 'text/csv': 'csv',
  'application/msword': 'doc', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.ms-excel': 'xls', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
};
const INLINE = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'text/plain']);
const who = (c: any) => c.get('admin')?.display_name ?? c.get('admin')?.username ?? c.get('user')?.id ?? 'admin';

async function readFile(c: any): Promise<{ file: File; form: FormData } | Response> {
  if (!(c.req.header('content-type') ?? '').includes('multipart/form-data')) return c.json({ success: false, error: 'Send multipart/form-data with a file field' }, 400);
  const form = await c.req.formData();
  const file = form.get('file');
  if (!file || typeof file === 'string') return c.json({ success: false, error: 'No file provided' }, 400);
  const f = file as File;
  if (!TYPES[f.type]) return c.json({ success: false, error: 'File type not allowed (PDF, images, Word, Excel, CSV, text)' }, 415);
  if (f.size > MAX_BYTES) return c.json({ success: false, error: 'File is larger than 10 MB' }, 413);
  if (f.size === 0) return c.json({ success: false, error: 'File is empty' }, 400);
  return { file: f, form };
}
const keyFor = (company: string, id: string, version: number, type: string) => `${company}/documents/${id}/v${version}.${TYPES[type]}`;

/** POST /upload (multipart: file, document_type, optional document_number, document_date, industry, entity_type, entity_id, amount, description) */
documents.post('/upload', async (c) => {
  try {
    const user = c.get('user');
    const r = await readFile(c);
    if (r instanceof Response) return r;
    const { file, form } = r;
    const g = (k: string) => { const v = form.get(k); return typeof v === 'string' && v.trim() ? v.trim() : null; };
    const industry = g('industry');
    if (industry && !['dairy', 'poultry', 'paper', 'shared'].includes(industry)) return c.json({ success: false, error: 'Invalid industry' }, 400);
    const amount = g('amount') ? Number(g('amount')) : null;
    if (amount !== null && !isFinite(amount)) return c.json({ success: false, error: 'Invalid amount' }, 400);
    const id = generateId();
    const path = keyFor(user.company_id, id, 1, file.type);
    await c.env.STORAGE.put(path, await file.arrayBuffer(), { httpMetadata: { contentType: file.type } });
    await c.env.DB.prepare(
      `INSERT INTO documents (id, company_id, document_type, document_number, document_date, industry, entity_type, entity_id, storage_path, file_name, file_size, mime_type, amount, description, uploaded_by, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    ).bind(id, user.company_id, g('document_type') ?? 'general', g('document_number'), g('document_date'), industry, g('entity_type'), g('entity_id'), path, file.name, file.size, file.type, amount, g('description'), user.id, now()).run();
    return c.json({ success: true, data: { id, file_name: file.name, mime_type: file.type, file_size: file.size } }, 201);
  } catch (err) {
    console.error('POST /documents/upload error:', err);
    return c.json({ success: false, error: 'Failed to upload document' }, 500);
  }
});

/** GET / — list. ?archived=true for the archive; filters: document_type, industry, entity_type, entity_id, q */
documents.get('/', async (c) => {
  const user = c.get('user');
  const { entity_type, entity_id, document_type, industry, q, archived } = c.req.query();
  let sql = `SELECT id, document_type, document_number, document_date, industry, entity_type, entity_id, file_name, file_size, mime_type, amount, description, version, archived_at, created_at FROM documents WHERE company_id = ? AND archived_at IS ${archived === 'true' ? 'NOT NULL' : 'NULL'}`;
  const b: unknown[] = [user.company_id];
  for (const [col, v] of [['entity_type', entity_type], ['entity_id', entity_id], ['document_type', document_type], ['industry', industry]] as const) if (v) { sql += ` AND ${col} = ?`; b.push(v); }
  if (q) { sql += ` AND (file_name LIKE ? OR description LIKE ? OR document_number LIKE ?)`; b.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  const rows = await c.env.DB.prepare(sql + ` ORDER BY created_at DESC LIMIT 300`).bind(...b).all();
  return c.json({ success: true, data: rows.results });
});

async function find(c: any, id: string) {
  return c.env.DB.prepare(`SELECT * FROM documents WHERE id = ? AND company_id = ?`).bind(id, c.get('user').company_id).first();
}

documents.get('/:id', async (c) => {
  const doc: any = await find(c, c.req.param('id'));
  if (!doc) return c.json({ success: false, error: 'Document not found' }, 404);
  const versions = await c.env.DB.prepare(`SELECT id, version, file_name, file_size, replaced_at FROM document_versions WHERE document_id = ? ORDER BY version DESC`).bind(doc.id).all();
  const { storage_path, ...safe } = doc; void storage_path;
  return c.json({ success: true, data: { ...safe, previous_versions: versions.results } });
});

/** GET /:id/download?inline=1&version=N — stream the file (private; never a public URL). */
documents.get('/:id/download', async (c) => {
  const doc: any = await find(c, c.req.param('id'));
  if (!doc) return c.json({ success: false, error: 'Document not found' }, 404);
  let path = doc.storage_path as string, name = doc.file_name as string, type = doc.mime_type as string;
  const v = c.req.query('version');
  if (v && Number(v) !== doc.version) {
    const old: any = await c.env.DB.prepare(`SELECT * FROM document_versions WHERE document_id = ? AND version = ?`).bind(doc.id, Number(v)).first();
    if (!old) return c.json({ success: false, error: 'Version not found' }, 404);
    path = old.storage_path; name = old.file_name; type = old.mime_type ?? type;
  }
  const obj = await c.env.STORAGE.get(path);
  if (!obj) return c.json({ success: false, error: 'File is missing from storage' }, 404);
  const inline = c.req.query('inline') === '1' && INLINE.has(type);
  return new Response(obj.body, { headers: {
    'Content-Type': inline ? type : 'application/octet-stream', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store',
    'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(name)}`,
  } });
});

/** PATCH /:id — edit details (not the file) */
documents.patch('/:id', async (c) => {
  const doc: any = await find(c, c.req.param('id'));
  if (!doc) return c.json({ success: false, error: 'Document not found' }, 404);
  const b = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const cols = ['document_type', 'document_number', 'document_date', 'description', 'entity_type', 'entity_id'] as const;
  const sets: string[] = [], vals: unknown[] = [];
  for (const k of cols) if (typeof b[k] === 'string') { sets.push(`${k} = ?`); vals.push(b[k]); }
  if (!sets.length) return c.json({ success: false, error: 'Nothing to update' }, 400);
  await c.env.DB.prepare(`UPDATE documents SET ${sets.join(', ')} WHERE id = ?`).bind(...vals, doc.id).run();
  return c.json({ success: true });
});

/** POST /:id/replace (multipart: file) — new version; the previous file is kept. */
documents.post('/:id/replace', async (c) => {
  const doc: any = await find(c, c.req.param('id'));
  if (!doc) return c.json({ success: false, error: 'Document not found' }, 404);
  if (doc.archived_at) return c.json({ success: false, error: 'Restore the document before replacing it' }, 409);
  const r = await readFile(c);
  if (r instanceof Response) return r;
  const next = (doc.version ?? 1) + 1;
  const path = keyFor(c.get('user').company_id, doc.id, next, r.file.type);
  await c.env.STORAGE.put(path, await r.file.arrayBuffer(), { httpMetadata: { contentType: r.file.type } });
  await c.env.DB.batch([
    c.env.DB.prepare(`INSERT INTO document_versions (id, document_id, version, storage_path, file_name, mime_type, file_size, replaced_by, replaced_at) VALUES (?,?,?,?,?,?,?,?,?)`)
      .bind(generateId(), doc.id, doc.version ?? 1, doc.storage_path, doc.file_name, doc.mime_type, doc.file_size, who(c), now()),
    c.env.DB.prepare(`UPDATE documents SET storage_path=?, file_name=?, mime_type=?, file_size=?, version=? WHERE id=?`).bind(path, r.file.name, r.file.type, r.file.size, next, doc.id),
  ]);
  return c.json({ success: true, data: { version: next } });
});

/** DELETE /:id — archives (hidden from the list, file kept, restorable). */
documents.delete('/:id', async (c) => {
  const doc: any = await find(c, c.req.param('id'));
  if (!doc) return c.json({ success: false, error: 'Document not found' }, 404);
  await c.env.DB.prepare(`UPDATE documents SET archived_at = ?, archived_by = ? WHERE id = ?`).bind(now(), who(c), doc.id).run();
  return c.json({ success: true, message: 'Document archived. The stored file is kept and it can be restored.' });
});
documents.post('/:id/restore', async (c) => {
  const r = await c.env.DB.prepare(`UPDATE documents SET archived_at = NULL, archived_by = NULL WHERE id = ? AND company_id = ? AND archived_at IS NOT NULL`).bind(c.req.param('id'), c.get('user').company_id).run();
  if (!r.meta?.changes) return c.json({ success: false, error: 'Document not found or not archived' }, 404);
  return c.json({ success: true });
});

export default documents;
