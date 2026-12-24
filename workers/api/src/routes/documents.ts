import { Hono } from 'hono';
import { z } from 'zod';
import { type Env, generateId, now } from '../lib/db';
import { authMiddleware } from '../middleware/auth';

const documents = new Hono<Env>();
documents.use('*', authMiddleware);

const UploadRequestSchema = z.object({
  file_name: z.string().min(1),
  mime_type: z.string(),
  file_size: z.number().positive().optional(),
  document_type: z.string().min(1),
  document_number: z.string().optional(),
  document_date: z.string().optional(),
  due_date: z.string().optional(),
  industry: z.enum(['dairy', 'poultry', 'paper', 'shared']).optional(),
  entity_type: z.string().optional(),
  entity_id: z.string().optional(),
  amount: z.number().optional(),
  description: z.string().optional(),
});

/** POST /upload — returns R2 presigned upload URL */
documents.post('/upload', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const storage = c.env.STORAGE;

    const body = await c.req.json();
    const parsed = UploadRequestSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    // Build R2 storage path
    const ext = d.file_name.includes('.') ? d.file_name.split('.').pop() : 'bin';
    const storagePath = `${user.company_id}/${d.document_type}/${id}.${ext}`;

    // Create presigned upload URL (valid 15 minutes)
    const uploadUrl = await storage.createMultipartUpload(storagePath);

    // Save document record
    await db
      .prepare(
        `INSERT INTO documents (id, company_id, document_type, document_number,
           document_date, due_date, industry, entity_type, entity_id,
           storage_path, file_name, file_size, mime_type, amount, description,
           uploaded_by, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, d.document_type, d.document_number ?? null,
        d.document_date ?? null, d.due_date ?? null, d.industry ?? null,
        d.entity_type ?? null, d.entity_id ?? null, storagePath, d.file_name,
        d.file_size ?? null, d.mime_type, d.amount ?? null, d.description ?? null,
        user.id, ts,
      )
      .run();

    return c.json({
      success: true,
      data: {
        document_id: id,
        storage_path: storagePath,
        upload_key: uploadUrl.uploadId,
        message: 'Use R2 multipart upload with the uploadId above',
      },
    });
  } catch (err) {
    console.error('POST /upload error:', err);
    return c.json({ success: false, error: 'Failed to initiate upload' }, 500);
  }
});

/** GET /:id — get document with presigned download info */
documents.get('/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const storage = c.env.STORAGE;
    const id = c.req.param('id');

    const doc = await db
      .prepare(`SELECT * FROM documents WHERE id = ? AND company_id = ?`)
      .bind(id, user.company_id)
      .first<{ storage_path: string; file_name: string; mime_type: string } & Record<string, unknown>>();

    if (!doc) return c.json({ success: false, error: 'Document not found' }, 404);

    // Get the R2 object metadata (actual download via worker serving)
    const object = await storage.head(doc.storage_path);
    const exists = object !== null;

    return c.json({
      success: true,
      data: {
        ...doc,
        r2_exists: exists,
        // Frontend should fetch: /api/v1/documents/:id/download for the actual file
      },
    });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch document' }, 500);
  }
});

/** GET / — list documents */
documents.get('/', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { entity_type, entity_id, document_type, industry } = c.req.query();

    let query = `SELECT * FROM documents WHERE company_id = ?`;
    const binds: unknown[] = [user.company_id];

    if (entity_type)    { query += ` AND entity_type = ?`;    binds.push(entity_type); }
    if (entity_id)      { query += ` AND entity_id = ?`;      binds.push(entity_id); }
    if (document_type)  { query += ` AND document_type = ?`;  binds.push(document_type); }
    if (industry)       { query += ` AND industry = ?`;       binds.push(industry); }

    query += ` ORDER BY created_at DESC LIMIT 200`;

    const rows = await db.prepare(query).bind(...binds).all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch documents' }, 500);
  }
});

/** DELETE /:id — delete from R2 + DB */
documents.delete('/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const storage = c.env.STORAGE;
    const id = c.req.param('id');

    const doc = await db
      .prepare(`SELECT * FROM documents WHERE id = ? AND company_id = ?`)
      .bind(id, user.company_id)
      .first<{ storage_path: string }>();

    if (!doc) return c.json({ success: false, error: 'Document not found' }, 404);

    // Delete from R2
    await storage.delete(doc.storage_path);

    // Delete from DB
    await db
      .prepare(`DELETE FROM documents WHERE id = ? AND company_id = ?`)
      .bind(id, user.company_id)
      .run();

    return c.json({ success: true, message: 'Document deleted' });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to delete document' }, 500);
  }
});

export default documents;
