import { Hono } from 'hono';
import { type Env, generateId, now } from '../lib/db';
import { authMiddleware } from '../middleware/auth';
import { can } from '../lib/permissions';

// Private photo storage in R2. Objects are never public: they are read through this API (authenticated,
// company-scoped). Metadata lives in D1 (entity_photos); the entity's photo_url points at /api/v1/media/file/:id.

const media = new Hono<Env>();
media.use('*', authMiddleware);

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

type EntityType = 'cow' | 'calf' | 'medicine';
const TABLE: Record<EntityType, string> = { cow: 'cows', calf: 'calves', medicine: 'medicine_items' };
const MODULE: Record<EntityType, string> = { cow: 'cow', calf: 'cow', medicine: 'medicine' };
const isEntity = (v: unknown): v is EntityType => v === 'cow' || v === 'calf' || v === 'medicine';

const fileUrl = (photoId: string) => `/api/v1/media/file/${photoId}`;

/** POST /upload  (multipart: file, entity_type, entity_id, make_primary=1|0) */
media.post('/upload', async (c) => {
  const user = c.get('user');
  try {
    const ct = c.req.header('content-type') ?? '';
    if (!ct.includes('multipart/form-data')) return c.json({ success: false, error: 'Send multipart/form-data with a file field' }, 400);
    const form = await c.req.formData();
    const file = form.get('file');
    const entityType = String(form.get('entity_type') ?? '');
    const entityId = String(form.get('entity_id') ?? '');
    const makePrimary = String(form.get('make_primary') ?? '1') !== '0';

    if (!isEntity(entityType) || !entityId) return c.json({ success: false, error: 'entity_type (cow|calf|medicine) and entity_id are required' }, 400);
    if (!can(user.role, 'upload', MODULE[entityType])) return c.json({ success: false, error: 'You do not have permission to upload photos here' }, 403);
    if (!file || typeof file === 'string') return c.json({ success: false, error: 'No file provided' }, 400);
    const f = file as File;
    const ext = TYPES[f.type];
    if (!ext) return c.json({ success: false, error: 'Only JPEG, PNG or WebP images are allowed' }, 415);
    if (f.size > MAX_BYTES) return c.json({ success: false, error: 'Image is larger than 5 MB' }, 413);
    if (f.size === 0) return c.json({ success: false, error: 'Image is empty' }, 422);

    const owner = await c.env.DB.prepare(`SELECT id FROM ${TABLE[entityType]} WHERE id = ? AND company_id = ?`).bind(entityId, user.company_id).first();
    if (!owner) return c.json({ success: false, error: `${entityType} not found` }, 404);

    const photoId = generateId();
    const key = `${user.company_id}/${entityType}/${entityId}/${photoId}.${ext}`;
    await c.env.STORAGE.put(key, await f.arrayBuffer(), {
      httpMetadata: { contentType: f.type },
      customMetadata: { entity_type: entityType, entity_id: entityId, uploaded_by: user.id },
    });
    // Verify the object really exists before recording it.
    if (!(await c.env.STORAGE.head(key))) return c.json({ success: false, error: 'Upload to storage failed' }, 500);

    const ts = now();
    const stmts = [] as D1PreparedStatement[];
    const hasPrimary = await c.env.DB.prepare(`SELECT 1 AS x FROM entity_photos WHERE company_id = ? AND entity_type = ? AND entity_id = ? AND is_primary = 1 AND archived_at IS NULL`).bind(user.company_id, entityType, entityId).first();
    const primary = makePrimary || !hasPrimary;
    if (primary) stmts.push(c.env.DB.prepare(`UPDATE entity_photos SET is_primary = 0 WHERE company_id = ? AND entity_type = ? AND entity_id = ?`).bind(user.company_id, entityType, entityId));
    stmts.push(c.env.DB.prepare(`INSERT INTO entity_photos (id, company_id, entity_type, entity_id, r2_key, content_type, size_bytes, original_name, is_primary, uploaded_by, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
      .bind(photoId, user.company_id, entityType, entityId, key, f.type, f.size, f.name ?? null, primary ? 1 : 0, user.id, ts));
    if (primary) stmts.push(c.env.DB.prepare(`UPDATE ${TABLE[entityType]} SET photo_url = ?, updated_at = ? WHERE id = ? AND company_id = ?`).bind(fileUrl(photoId), ts, entityId, user.company_id));
    stmts.push(c.env.DB.prepare(`INSERT INTO audit_logs (id, company_id, user_id, table_name, record_id, action, new_data, created_at) VALUES (?,?,?,?,?,?,?,?)`)
      .bind(generateId(), user.company_id, user.id, TABLE[entityType], entityId, 'UPDATE', JSON.stringify({ photo_added: photoId, primary }), ts));
    try {
      await c.env.DB.batch(stmts);
    } catch (dbErr) {
      await c.env.STORAGE.delete(key); // do not leave an orphan object when the DB write failed
      throw dbErr;
    }
    return c.json({ success: true, data: { id: photoId, url: fileUrl(photoId), is_primary: primary, content_type: f.type, size_bytes: f.size } }, 201);
  } catch (err) {
    console.error('POST /media/upload error:', err);
    return c.json({ success: false, error: 'Failed to upload photo' }, 500);
  }
});

/** GET /file/:id — stream the image (authenticated, same company only) */
media.get('/file/:id', async (c) => {
  try {
    const user = c.get('user');
    const row = await c.env.DB.prepare(`SELECT r2_key, content_type, archived_at FROM entity_photos WHERE id = ? AND company_id = ?`).bind(c.req.param('id'), user.company_id).first<{ r2_key: string; content_type: string; archived_at: string | null }>();
    if (!row) return c.json({ success: false, error: 'Photo not found' }, 404);
    const obj = await c.env.STORAGE.get(row.r2_key);
    if (!obj) return c.json({ success: false, error: 'Photo file is missing from storage' }, 404);
    return new Response(obj.body, { headers: { 'Content-Type': row.content_type, 'Cache-Control': 'private, max-age=3600' } });
  } catch (err) {
    console.error('GET /media/file error:', err);
    return c.json({ success: false, error: 'Failed to read photo' }, 500);
  }
});

/** GET /:entityType/:entityId — photo history (newest first, includes archived with archived_at set) */
media.get('/:entityType/:entityId', async (c) => {
  try {
    const user = c.get('user');
    const t = c.req.param('entityType');
    if (!isEntity(t)) return c.json({ success: false, error: 'Unknown entity type' }, 400);
    const rows = await c.env.DB.prepare(`SELECT id, is_primary, content_type, size_bytes, original_name, created_at, archived_at FROM entity_photos WHERE company_id = ? AND entity_type = ? AND entity_id = ? ORDER BY created_at DESC`).bind(user.company_id, t, c.req.param('entityId')).all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results.map((r) => ({ ...r, url: fileUrl(r.id as string) })) });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to list photos' }, 500);
  }
});

/** DELETE /:id — archive (keeps the R2 object and the history row) */
media.delete('/:id', async (c) => {
  try {
    const user = c.get('user');
    const row = await c.env.DB.prepare(`SELECT id, entity_type, entity_id, is_primary FROM entity_photos WHERE id = ? AND company_id = ? AND archived_at IS NULL`).bind(c.req.param('id'), user.company_id).first<{ id: string; entity_type: EntityType; entity_id: string; is_primary: number }>();
    if (!row) return c.json({ success: false, error: 'Photo not found' }, 404);
    if (!can(user.role, 'archive', MODULE[row.entity_type])) return c.json({ success: false, error: 'You do not have permission to remove photos' }, 403);
    const ts = now();
    const stmts = [c.env.DB.prepare(`UPDATE entity_photos SET archived_at = ?, archived_by = ?, is_primary = 0 WHERE id = ?`).bind(ts, user.id, row.id)];
    if (row.is_primary) {
      const next = await c.env.DB.prepare(`SELECT id FROM entity_photos WHERE company_id = ? AND entity_type = ? AND entity_id = ? AND archived_at IS NULL AND id != ? ORDER BY created_at DESC LIMIT 1`).bind(user.company_id, row.entity_type, row.entity_id, row.id).first<{ id: string }>();
      if (next) stmts.push(c.env.DB.prepare(`UPDATE entity_photos SET is_primary = 1 WHERE id = ?`).bind(next.id));
      stmts.push(c.env.DB.prepare(`UPDATE ${TABLE[row.entity_type]} SET photo_url = ?, updated_at = ? WHERE id = ? AND company_id = ?`).bind(next ? fileUrl(next.id) : null, ts, row.entity_id, user.company_id));
    }
    await c.env.DB.batch(stmts);
    return c.json({ success: true });
  } catch (err) {
    console.error('DELETE /media error:', err);
    return c.json({ success: false, error: 'Failed to remove photo' }, 500);
  }
});

export default media;
