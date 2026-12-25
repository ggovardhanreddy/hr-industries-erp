import { Hono } from 'hono';
import { z } from 'zod';
import { type Env, generateId, now, today } from '../lib/db';
import { authMiddleware } from '../middleware/auth';

const journal = new Hono<Env>();
journal.use('*', authMiddleware);

const JournalEntrySchema = z.object({
  content: z.string().min(1).max(5000),
  entry_type: z.enum(['note','observation','instruction','reminder']).optional().default('note'),
  attachments: z.array(z.object({
    type: z.enum(['image','audio','video','document']),
    url: z.string(), name: z.string(), size: z.number().optional(),
  })).optional().default([]),
  parent_id: z.string().optional(),
  visibility: z.enum(['all','managers','owner']).optional().default('all'),
  follow_up_date: z.string().optional(),
  is_pinned: z.boolean().optional().default(false),
});

const EditEntrySchema = z.object({
  content: z.string().min(1).max(5000).optional(),
  is_pinned: z.boolean().optional(),
});

const ConvertEntrySchema = z.object({
  target_type: z.enum(['health_observation','task']),
  record_date: z.string().optional(),
  title: z.string().optional(),
  priority: z.string().optional(),
  assigned_to: z.string().optional(),
});

// GET /journal/followups/pending — must be before /:entityType/:entityId
journal.get('/followups/pending', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const twoDays = new Date();
    twoDays.setDate(twoDays.getDate() + 2);
    const twoDaysStr = twoDays.toISOString().split('T')[0];
    const rows = await db
      .prepare(`SELECT * FROM cow_journal WHERE company_id=? AND follow_up_done=0 AND follow_up_date IS NOT NULL AND follow_up_date<=? AND deleted_at IS NULL ORDER BY follow_up_date ASC`)
      .bind(user.company_id, twoDaysStr).all<Record<string,unknown>>();
    return c.json({ success: true, data: rows.results.map(r => ({ ...r, attachments: r.attachments ? JSON.parse(r.attachments as string) : [] })) });
  } catch (err) { return c.json({ success: false, error: 'Failed to fetch pending follow-ups' }, 500); }
});

// GET /:entityType/:entityId
journal.get('/:entityType/:entityId', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { entityType, entityId } = c.req.param();
    const { pinned_only, limit: lim, before_id } = c.req.query();
    const limit = Math.min(Number(lim)||50, 100);
    let q = `SELECT cj.*, (SELECT COUNT(*) FROM cow_journal r WHERE r.parent_id=cj.id AND r.deleted_at IS NULL) AS reply_count FROM cow_journal cj WHERE cj.company_id=? AND cj.entity_type=? AND cj.entity_id=? AND cj.parent_id IS NULL AND cj.deleted_at IS NULL`;
    const binds: unknown[] = [user.company_id, entityType, entityId];
    if (pinned_only==='true') q += ` AND cj.is_pinned=1`;
    if (before_id) { q += ` AND cj.id<?`; binds.push(before_id); }
    q += ` ORDER BY cj.is_pinned DESC, cj.created_at DESC LIMIT ?`;
    binds.push(limit);
    const rows = await db.prepare(q).bind(...binds).all<Record<string,unknown>>();
    const entries = rows.results.map(r => ({ ...r, attachments: r.attachments ? JSON.parse(r.attachments as string) : [], edit_history: r.edit_history ? JSON.parse(r.edit_history as string) : [] }));
    return c.json({ success: true, data: entries, count: entries.length });
  } catch (err) { console.error('GET journal:', err); return c.json({ success: false, error: 'Failed to fetch journal entries' }, 500); }
});

// POST /:entityType/:entityId
journal.post('/:entityType/:entityId', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { entityType, entityId } = c.req.param();
    const parsed = JournalEntrySchema.safeParse(await c.req.json());
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);
    const d = parsed.data;
    const id = generateId();
    const ts = now();
    await db.prepare(
      `INSERT INTO cow_journal (id,company_id,entity_type,entity_id,parent_id,entry_type,content,attachments,is_pinned,visibility,follow_up_date,follow_up_done,created_by,created_by_name,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
    ).bind(id,user.company_id,entityType,entityId,d.parent_id??null,d.entry_type,d.content,JSON.stringify(d.attachments),d.is_pinned?1:0,d.visibility,d.follow_up_date??null,0,user.id,(user as any).name??(user as any).email??'Unknown',ts,ts).run();
    const row = await db.prepare(`SELECT * FROM cow_journal WHERE id=?`).bind(id).first<Record<string,unknown>>();
    return c.json({ success: true, data: { ...(row??{id}), attachments: row?.attachments?JSON.parse(row.attachments as string):[], edit_history:[] } }, 201);
  } catch (err) { console.error('POST journal:', err); return c.json({ success: false, error: 'Failed to create journal entry' }, 500); }
});

// GET /:entityType/:entityId/:id
journal.get('/:entityType/:entityId/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { entityType, entityId, id } = c.req.param();
    const entry = await db.prepare(`SELECT * FROM cow_journal WHERE id=? AND company_id=? AND entity_type=? AND entity_id=? AND deleted_at IS NULL`).bind(id,user.company_id,entityType,entityId).first<Record<string,unknown>>();
    if (!entry) return c.json({ success: false, error: 'Entry not found' }, 404);
    const replies = await db.prepare(`SELECT * FROM cow_journal WHERE parent_id=? AND deleted_at IS NULL ORDER BY created_at ASC`).bind(id).all<Record<string,unknown>>();
    return c.json({ success: true, data: { ...entry, attachments: entry.attachments?JSON.parse(entry.attachments as string):[], edit_history: entry.edit_history?JSON.parse(entry.edit_history as string):[], replies: replies.results.map(r=>({...r,attachments:r.attachments?JSON.parse(r.attachments as string):[]})) } });
  } catch (err) { return c.json({ success: false, error: 'Failed to fetch journal entry' }, 500); }
});

// PATCH /:entityType/:entityId/:id/followup
journal.patch('/:entityType/:entityId/:id/followup', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { entityType, entityId, id } = c.req.param();
    const ts = now();
    const entry = await db.prepare(`SELECT id FROM cow_journal WHERE id=? AND company_id=? AND entity_type=? AND entity_id=? AND deleted_at IS NULL`).bind(id,user.company_id,entityType,entityId).first<{id:string}>();
    if (!entry) return c.json({ success: false, error: 'Entry not found' }, 404);
    await db.prepare(`UPDATE cow_journal SET follow_up_done=1,updated_at=? WHERE id=? AND company_id=?`).bind(ts,id,user.company_id).run();
    return c.json({ success: true, message: 'Follow-up marked as done' });
  } catch (err) { return c.json({ success: false, error: 'Failed to update follow-up' }, 500); }
});

// PATCH /:entityType/:entityId/:id
journal.patch('/:entityType/:entityId/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { entityType, entityId, id } = c.req.param();
    const parsed = EditEntrySchema.safeParse(await c.req.json());
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);
    const d = parsed.data;
    const ts = now();
    const existing = await db.prepare(`SELECT * FROM cow_journal WHERE id=? AND company_id=? AND entity_type=? AND entity_id=? AND deleted_at IS NULL`).bind(id,user.company_id,entityType,entityId).first<Record<string,unknown>>();
    if (!existing) return c.json({ success: false, error: 'Entry not found' }, 404);
    const fields: string[] = ['updated_at = ?'];
    const vals: unknown[] = [ts];
    if (d.content !== undefined) {
      const history: unknown[] = existing.edit_history ? JSON.parse(existing.edit_history as string) : [];
      history.push({ content: existing.content, edited_at: ts, edited_by: user.id });
      fields.push('content=?','edit_history=?','is_edited=1');
      vals.push(d.content, JSON.stringify(history));
    }
    if (d.is_pinned !== undefined) { fields.push('is_pinned=?'); vals.push(d.is_pinned?1:0); }
    vals.push(id, user.company_id);
    await db.prepare(`UPDATE cow_journal SET ${fields.join(',')} WHERE id=? AND company_id=?`).bind(...vals).run();
    const row = await db.prepare(`SELECT * FROM cow_journal WHERE id=?`).bind(id).first<Record<string,unknown>>();
    return c.json({ success: true, data: { ...(row??{}), attachments: row?.attachments?JSON.parse(row.attachments as string):[], edit_history: row?.edit_history?JSON.parse(row.edit_history as string):[] } });
  } catch (err) { return c.json({ success: false, error: 'Failed to update journal entry' }, 500); }
});

// DELETE /:entityType/:entityId/:id
journal.delete('/:entityType/:entityId/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { entityType, entityId, id } = c.req.param();
    const ts = now();
    const entry = await db.prepare(`SELECT id FROM cow_journal WHERE id=? AND company_id=? AND entity_type=? AND entity_id=? AND deleted_at IS NULL`).bind(id,user.company_id,entityType,entityId).first<{id:string}>();
    if (!entry) return c.json({ success: false, error: 'Entry not found' }, 404);
    await db.prepare(`UPDATE cow_journal SET deleted_at=? WHERE id=? AND company_id=?`).bind(ts,id,user.company_id).run();
    return c.json({ success: true, message: 'Entry deleted' });
  } catch (err) { return c.json({ success: false, error: 'Failed to delete journal entry' }, 500); }
});

// POST /:entityType/:entityId/:id/convert
journal.post('/:entityType/:entityId/:id/convert', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { entityType, entityId, id } = c.req.param();
    const parsed = ConvertEntrySchema.safeParse(await c.req.json());
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);
    const d = parsed.data;
    const ts = now();
    const dateStr = today();
    const entry = await db.prepare(`SELECT * FROM cow_journal WHERE id=? AND company_id=? AND deleted_at IS NULL`).bind(id,user.company_id).first<Record<string,unknown>>();
    if (!entry) return c.json({ success: false, error: 'Entry not found' }, 404);
    let linkedRecordId: string | null = null;
    if (d.target_type === 'health_observation') {
      linkedRecordId = generateId();
      await db.prepare(`INSERT INTO cow_health_records (id,company_id,cow_id,record_type,record_date,symptoms,notes,created_at) VALUES (?,?,?,?,?,?,?,?)`).bind(linkedRecordId,user.company_id,entityId,'examination',d.record_date??dateStr,entry.content,`Converted from journal entry ${id}`,ts).run();
    } else if (d.target_type === 'task') {
      linkedRecordId = generateId();
      await db.prepare(`INSERT INTO tasks (id,company_id,title,description,priority,assigned_to,entity_type,entity_id,status,created_by,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).bind(linkedRecordId,user.company_id,d.title??`Follow-up: ${(entry.content as string).slice(0,50)}`,entry.content,d.priority??'medium',d.assigned_to??null,entityType,entityId,'open',user.id,ts,ts).run();
    }
    await db.prepare(`UPDATE cow_journal SET entry_type='converted',linked_record_type=?,linked_record_id=?,updated_at=? WHERE id=? AND company_id=?`).bind(d.target_type,linkedRecordId,ts,id,user.company_id).run();
    return c.json({ success: true, data: { linked_record_type: d.target_type, linked_record_id: linkedRecordId } });
  } catch (err) { console.error('Convert journal:', err); return c.json({ success: false, error: 'Failed to convert journal entry' }, 500); }
});

export default journal;
