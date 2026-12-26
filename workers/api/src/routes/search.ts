import { Hono } from 'hono';
import { type Env } from '../lib/db';
import { authMiddleware } from '../middleware/auth';

// Global search. Every query is scoped to the caller's company, and each group is gated
// by a permission check. Sensitive employee fields (ID numbers, bank details) are never returned.

const search = new Hono<Env>();
search.use('*', authMiddleware);

interface Hit { type: string; id: string; title: string; subtitle?: string; href: string }

// Roles that may see each group. Today the user roles are owner / partner, both allowed everywhere.
const GROUP_ROLES: Record<string, string[]> = {
  animals: ['owner', 'partner', 'public'],
  stock: ['owner', 'partner', 'public'],
  suppliers: ['owner', 'partner', 'public'],
  people: ['owner', 'partner'],
  work: ['owner', 'partner', 'public'],
  notes: ['owner', 'partner', 'public'],
  documents: ['owner', 'partner'],
  purchasing: ['owner', 'partner', 'public'],
};

search.get('/', async (c) => {
  try {
    const user = c.get('user');
    const q = (c.req.query('q') ?? '').trim();
    if (q.length < 2) return c.json({ success: false, error: 'Type at least 2 characters' }, 400);
    const like = `%${q.replace(/[%_]/g, (m) => `\\${m}`)}%`;
    const db = c.env.DB;
    const co = user.company_id;
    const allowed = (g: string) => GROUP_ROLES[g]?.includes(user.role);
    const hits: Hit[] = [];

    const run = async <T>(group: string, sql: string, map: (r: T) => Hit, ...binds: unknown[]) => {
      if (!allowed(group)) return;
      const rows = await db.prepare(sql).bind(...binds).all<T>();
      for (const r of rows.results) hits.push(map(r));
    };

    await Promise.all([
      run<any>('animals', `SELECT id, cow_id, ear_tag, name, breed, shed FROM cows WHERE company_id = ? AND deleted_at IS NULL AND (name LIKE ? ESCAPE '\\' OR ear_tag LIKE ? ESCAPE '\\' OR cow_id LIKE ? ESCAPE '\\' OR breed LIKE ? ESCAPE '\\' OR shed LIKE ? ESCAPE '\\') LIMIT 10`,
        (r) => ({ type: 'Cow', id: r.id, title: r.name || r.cow_id, subtitle: [r.ear_tag && `Tag ${r.ear_tag}`, r.breed, r.shed].filter(Boolean).join(' · '), href: `/dairy/cows/${r.id}` }), co, like, like, like, like, like),
      run<any>('animals', `SELECT id, calf_id, name, breed, shed FROM calves WHERE company_id = ? AND deleted_at IS NULL AND (name LIKE ? ESCAPE '\\' OR calf_id LIKE ? ESCAPE '\\' OR breed LIKE ? ESCAPE '\\') LIMIT 10`,
        (r) => ({ type: 'Calf', id: r.id, title: r.name || r.calf_id, subtitle: [r.breed, r.shed].filter(Boolean).join(' · '), href: `/dairy/calves/${r.id}` }), co, like, like, like),
      run<any>('stock', `SELECT id, name, category, current_stock, unit FROM medicine_items WHERE company_id = ? AND (name LIKE ? ESCAPE '\\' OR generic_name LIKE ? ESCAPE '\\') LIMIT 10`,
        (r) => ({ type: 'Medicine', id: r.id, title: r.name, subtitle: `${r.current_stock} ${r.unit} in stock`, href: '/medicines' }), co, like, like),
      run<any>('stock', `SELECT id, name, current_stock, unit FROM feed_items WHERE company_id = ? AND name LIKE ? ESCAPE '\\' LIMIT 10`,
        (r) => ({ type: 'Feed', id: r.id, title: r.name, subtitle: `${r.current_stock} ${r.unit} in stock`, href: '/feed' }), co, like),
      run<any>('suppliers', `SELECT id, name, phone FROM suppliers WHERE company_id = ? AND deleted_at IS NULL AND (name LIKE ? ESCAPE '\\' OR phone LIKE ? ESCAPE '\\') LIMIT 10`,
        (r) => ({ type: 'Supplier', id: r.id, title: r.name, subtitle: r.phone ?? undefined, href: '/purchasing' }), co, like, like),
      run<any>('purchasing', `SELECT id, po_number, status FROM purchase_orders WHERE company_id = ? AND po_number LIKE ? ESCAPE '\\' LIMIT 5`,
        (r) => ({ type: 'Purchase order', id: r.id, title: r.po_number, subtitle: r.status, href: '/purchasing' }), co, like),
      run<any>('purchasing', `SELECT id, pr_number, item_name, status FROM purchase_requests WHERE company_id = ? AND (pr_number LIKE ? ESCAPE '\\' OR item_name LIKE ? ESCAPE '\\') LIMIT 5`,
        (r) => ({ type: 'Purchase request', id: r.id, title: `${r.pr_number} · ${r.item_name}`, subtitle: r.status, href: '/purchasing' }), co, like, like),
      run<any>('people', `SELECT id, full_name, employee_code, designation FROM employees WHERE company_id = ? AND deleted_at IS NULL AND (full_name LIKE ? ESCAPE '\\' OR employee_code LIKE ? ESCAPE '\\') LIMIT 10`,
        (r) => ({ type: 'Employee', id: r.id, title: r.full_name, subtitle: [r.employee_code, r.designation].filter(Boolean).join(' · '), href: '/employees' }), co, like, like),
      run<any>('work', `SELECT id, title, status, priority FROM tasks WHERE company_id = ? AND (title LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\') LIMIT 10`,
        (r) => ({ type: 'Task', id: r.id, title: r.title, subtitle: `${r.status} · ${r.priority}`, href: '/tasks' }), co, like, like),
      run<any>('notes', `SELECT j.id, j.entity_type, j.entity_id, j.content FROM cow_journal j WHERE j.company_id = ? AND j.deleted_at IS NULL AND j.content LIKE ? ESCAPE '\\' ORDER BY j.created_at DESC LIMIT 10`,
        (r) => ({ type: 'Health note', id: r.id, title: String(r.content).slice(0, 90), subtitle: r.entity_type, href: r.entity_type === 'calf' ? `/dairy/calves/${r.entity_id}` : `/dairy/cows/${r.entity_id}` }), co, like),
      run<any>('documents', `SELECT id, file_name, document_type, description FROM documents WHERE company_id = ? AND (file_name LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\' OR document_number LIKE ? ESCAPE '\\') LIMIT 10`,
        (r) => ({ type: 'Document', id: r.id, title: r.file_name ?? r.document_type, subtitle: r.description ?? r.document_type, href: '/documents' }), co, like, like, like),
    ]);

    return c.json({ success: true, data: hits, count: hits.length });
  } catch (err) {
    console.error('GET /search error:', err);
    return c.json({ success: false, error: 'Search failed' }, 500);
  }
});

export default search;
