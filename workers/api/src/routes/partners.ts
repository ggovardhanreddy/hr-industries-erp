import { Hono } from 'hono';
import { z } from 'zod';
import { type Env, generateId, now } from '../lib/db';
import { authMiddleware } from '../middleware/auth';

const partners = new Hono<Env>();
partners.use('*', authMiddleware);

const PartnerSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  phone: z.string().optional(),
  role: z.enum(['owner', 'partner']).default('partner'),
  capital_share: z.number().min(0).max(100).default(0),
  permissions: z.array(z.string()).default([]),
  status: z.enum(['invited', 'active', 'suspended']).optional().default('invited'),
  avatar_url: z.string().url().optional(),
});

const PermissionsSchema = z.object({
  permissions: z.array(z.string()),
});

/** GET / — list all partners in company */
partners.get('/', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;

    const rows = await db
      .prepare(
        `SELECT p.*, u.email AS user_email, u.full_name AS user_full_name, u.avatar_url AS user_avatar
         FROM partners p
         LEFT JOIN users u ON u.id = p.user_id
         WHERE p.company_id = ?
         ORDER BY p.created_at ASC`,
      )
      .bind(user.company_id)
      .all<Record<string, unknown>>();

    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch partners' }, 500);
  }
});

/** POST / — create partner (owner only) */
partners.post('/', async (c) => {
  try {
    const user = c.get('user');
    if (user.role !== 'owner') {
      return c.json({ success: false, error: 'Only owners can create partners' }, 403);
    }

    const db = c.env.DB;
    const body = await c.req.json();
    const parsed = PartnerSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    await db
      .prepare(
        `INSERT INTO partners (id, company_id, user_id, name, email, phone, role,
           capital_share, permissions, status, invited_at, avatar_url, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, null, d.name, d.email, d.phone ?? null, d.role,
        d.capital_share, JSON.stringify(d.permissions), d.status, ts,
        d.avatar_url ?? null, ts, ts,
      )
      .run();

    const row = await db.prepare(`SELECT * FROM partners WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    return c.json({ success: false, error: 'Failed to create partner' }, 500);
  }
});

/** PATCH /:id — update partner */
partners.patch('/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const id = c.req.param('id');

    // Partners can only update themselves; owners can update anyone
    if (user.role !== 'owner' && user.partner_id !== id) {
      return c.json({ success: false, error: 'Forbidden' }, 403);
    }

    const body = await c.req.json();
    const parsed = PartnerSchema.partial().safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const ts = now();
    const fields: string[] = [];
    const vals: unknown[] = [];

    for (const [k, v] of Object.entries(d)) {
      if (v !== undefined) {
        if (k === 'permissions') {
          fields.push(`permissions = ?`);
          vals.push(JSON.stringify(v));
        } else {
          fields.push(`${k} = ?`);
          vals.push(v);
        }
      }
    }

    if (fields.length === 0) return c.json({ success: false, error: 'No fields to update' }, 400);

    fields.push('updated_at = ?');
    vals.push(ts, id, user.company_id);

    await db
      .prepare(`UPDATE partners SET ${fields.join(', ')} WHERE id = ? AND company_id = ?`)
      .bind(...vals)
      .run();

    const row = await db.prepare(`SELECT * FROM partners WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to update partner' }, 500);
  }
});

/** PATCH /:id/permissions — update permissions (owner only) */
partners.patch('/:id/permissions', async (c) => {
  try {
    const user = c.get('user');
    if (user.role !== 'owner') {
      return c.json({ success: false, error: 'Only owners can modify permissions' }, 403);
    }

    const db = c.env.DB;
    const id = c.req.param('id');
    const body = await c.req.json();
    const parsed = PermissionsSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const ts = now();
    await db
      .prepare(
        `UPDATE partners SET permissions = ?, updated_at = ? WHERE id = ? AND company_id = ?`,
      )
      .bind(JSON.stringify(parsed.data.permissions), ts, id, user.company_id)
      .run();

    const row = await db.prepare(`SELECT * FROM partners WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to update permissions' }, 500);
  }
});

export default partners;
