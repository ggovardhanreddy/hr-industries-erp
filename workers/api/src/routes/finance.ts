import { Hono } from 'hono';
import { z } from 'zod';
import { type Env, generateId, now } from '../lib/db';
import { authMiddleware } from '../middleware/auth';

const finance = new Hono<Env>();
finance.use('*', authMiddleware);

// ── Zod Schemas ────────────────────────────────────────────────────────────────

const JournalLineInputSchema = z.object({
  account_id: z.string(),
  description: z.string().optional(),
  debit: z.number().nonnegative().default(0),
  credit: z.number().nonnegative().default(0),
  entity_type: z.string().optional(),
  entity_id: z.string().optional(),
});

const JournalEntrySchema = z.object({
  entry_number: z.string().min(1),
  entry_date: z.string(),
  description: z.string().min(1),
  industry: z.enum(['dairy', 'poultry', 'paper', 'shared']).default('shared'),
  reference_type: z.string().optional(),
  reference_id: z.string().optional(),
  lines: z.array(JournalLineInputSchema).min(2),
});

const BillSchema = z.object({
  bill_number: z.string().min(1),
  supplier_id: z.string(),
  industry: z.enum(['dairy', 'poultry', 'paper', 'shared']),
  bill_date: z.string(),
  due_date: z.string().optional(),
  subtotal: z.number().nonnegative(),
  tax_amount: z.number().nonnegative().default(0),
  total_amount: z.number().nonnegative(),
  description: z.string().optional(),
  attachment_url: z.string().optional(),
});

const InvoiceSchema = z.object({
  invoice_number: z.string().min(1),
  customer_id: z.string(),
  industry: z.enum(['dairy', 'poultry', 'paper', 'shared']),
  invoice_date: z.string(),
  due_date: z.string().optional(),
  subtotal: z.number().nonnegative(),
  tax_amount: z.number().nonnegative().default(0),
  total_amount: z.number().nonnegative(),
  description: z.string().optional(),
});

const PaymentSchema = z.object({
  payment_number: z.string().min(1),
  payment_type: z.enum(['outgoing', 'incoming']),
  industry: z.enum(['dairy', 'poultry', 'paper', 'shared']).default('shared'),
  payee_type: z.string().optional(),
  payee_id: z.string().optional(),
  bank_account_id: z.string().optional(),
  payment_method: z.string().optional(),
  amount: z.number().positive(),
  payment_date: z.string().optional(),
  reference: z.string().optional(),
  description: z.string().optional(),
  idempotency_key: z.string().optional(),
});

// ── Journal Entries ───────────────────────────────────────────────────────────

finance.get('/transactions', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { status, industry, from, to } = c.req.query();

    let query = `SELECT * FROM journal_entries WHERE company_id = ?`;
    const binds: unknown[] = [user.company_id];

    if (status)   { query += ` AND status = ?`;      binds.push(status); }
    if (industry) { query += ` AND industry = ?`;    binds.push(industry); }
    if (from)     { query += ` AND entry_date >= ?`; binds.push(from); }
    if (to)       { query += ` AND entry_date <= ?`; binds.push(to); }

    query += ` ORDER BY entry_date DESC, created_at DESC LIMIT 200`;

    const rows = await db.prepare(query).bind(...binds).all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results, count: rows.results.length });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch transactions' }, 500);
  }
});

finance.post('/transactions', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const body = await c.req.json();
    const parsed = JournalEntrySchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;

    // Validate that lines sum: total debit == total credit
    const totalDebit = d.lines.reduce((s, l) => s + l.debit, 0);
    const totalCredit = d.lines.reduce((s, l) => s + l.credit, 0);
    if (Math.abs(totalDebit - totalCredit) > 0.001) {
      return c.json(
        { success: false, error: `Journal entry not balanced: debit ${totalDebit} ≠ credit ${totalCredit}` },
        400,
      );
    }

    const id = generateId();
    const ts = now();

    await db
      .prepare(
        `INSERT INTO journal_entries (id, company_id, entry_number, entry_date, description,
           industry, reference_type, reference_id, status, total_debit, total_credit,
           created_by, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, d.entry_number, d.entry_date, d.description,
        d.industry, d.reference_type ?? null, d.reference_id ?? null,
        'draft', totalDebit, totalCredit, user.id, ts, ts,
      )
      .run();

    // Insert lines
    for (const line of d.lines) {
      await db
        .prepare(
          `INSERT INTO journal_lines (id, company_id, journal_entry_id, account_id,
             description, debit, credit, entity_type, entity_id, created_at)
           VALUES (?,?,?,?,?,?,?,?,?,?)`,
        )
        .bind(
          generateId(), user.company_id, id, line.account_id,
          line.description ?? null, line.debit, line.credit,
          line.entity_type ?? null, line.entity_id ?? null, ts,
        )
        .run();
    }

    const row = await db.prepare(`SELECT * FROM journal_entries WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    console.error('POST /transactions error:', err);
    return c.json({ success: false, error: 'Failed to create journal entry' }, 500);
  }
});

finance.post('/transactions/:id/post', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const entryId = c.req.param('id');

    const entry = await db
      .prepare(`SELECT * FROM journal_entries WHERE id = ? AND company_id = ?`)
      .bind(entryId, user.company_id)
      .first<{ status: string; total_debit: number; total_credit: number }>();

    if (!entry) return c.json({ success: false, error: 'Journal entry not found' }, 404);
    if (entry.status === 'posted') {
      return c.json({ success: false, error: 'Already posted' }, 400);
    }
    if (Math.abs(entry.total_debit - entry.total_credit) > 0.001 || entry.total_debit <= 0) {
      return c.json({ success: false, error: 'Cannot post: entry is not balanced' }, 400);
    }

    const ts = now();
    await db
      .prepare(
        `UPDATE journal_entries SET status = 'posted', posted_at = ?, posted_by = ?, updated_at = ?
         WHERE id = ? AND company_id = ?`,
      )
      .bind(ts, user.id, ts, entryId, user.company_id)
      .run();

    return c.json({ success: true, message: 'Journal entry posted' });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to post journal entry' }, 500);
  }
});

// ── Bills ──────────────────────────────────────────────────────────────────────

finance.get('/bills', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { status, supplier_id, industry } = c.req.query();

    let query = `SELECT b.*, s.name AS supplier_name
                 FROM bills b JOIN suppliers s ON s.id = b.supplier_id
                 WHERE b.company_id = ?`;
    const binds: unknown[] = [user.company_id];

    if (status)      { query += ` AND b.status = ?`;      binds.push(status); }
    if (supplier_id) { query += ` AND b.supplier_id = ?`; binds.push(supplier_id); }
    if (industry)    { query += ` AND b.industry = ?`;    binds.push(industry); }

    query += ` ORDER BY b.bill_date DESC LIMIT 200`;

    const rows = await db.prepare(query).bind(...binds).all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch bills' }, 500);
  }
});

finance.post('/bills', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const body = await c.req.json();
    const parsed = BillSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    await db
      .prepare(
        `INSERT INTO bills (id, company_id, bill_number, supplier_id, industry,
           bill_date, due_date, subtotal, tax_amount, total_amount, paid_amount,
           status, description, attachment_url, created_by, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, d.bill_number, d.supplier_id, d.industry,
        d.bill_date, d.due_date ?? null, d.subtotal, d.tax_amount, d.total_amount,
        0, 'draft', d.description ?? null, d.attachment_url ?? null,
        user.id, ts, ts,
      )
      .run();

    const row = await db.prepare(`SELECT * FROM bills WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    return c.json({ success: false, error: 'Failed to create bill' }, 500);
  }
});

finance.get('/bills/:id', async (c) => {
  try {
    const user = c.get('user');
    const row = await c.env.DB
      .prepare(
        `SELECT b.*, s.name AS supplier_name, s.phone AS supplier_phone
         FROM bills b JOIN suppliers s ON s.id = b.supplier_id
         WHERE b.id = ? AND b.company_id = ?`,
      )
      .bind(c.req.param('id'), user.company_id).first<Record<string, unknown>>();
    if (!row) return c.json({ success: false, error: 'Bill not found' }, 404);
    return c.json({ success: true, data: { ...row, suppliers: { name: row.supplier_name, phone: row.supplier_phone } } });
  } catch {
    return c.json({ success: false, error: 'Failed to fetch bill' }, 500);
  }
});

finance.patch('/bills/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const id = c.req.param('id');
    const body = await c.req.json();
    const parsed = BillSchema.partial().safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const ts = now();
    const fields: string[] = [];
    const vals: unknown[] = [];

    for (const [k, v] of Object.entries(d)) {
      if (v !== undefined) { fields.push(`${k} = ?`); vals.push(v); }
    }
    if (fields.length === 0) return c.json({ success: false, error: 'No fields to update' }, 400);

    fields.push('updated_at = ?');
    vals.push(ts, id, user.company_id);

    await db
      .prepare(`UPDATE bills SET ${fields.join(', ')} WHERE id = ? AND company_id = ?`)
      .bind(...vals)
      .run();

    const row = await db.prepare(`SELECT * FROM bills WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to update bill' }, 500);
  }
});

// ── Invoices ──────────────────────────────────────────────────────────────────

finance.get('/invoices', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { status, customer_id, industry } = c.req.query();

    let query = `SELECT i.*, cu.name AS customer_name
                 FROM invoices i JOIN customers cu ON cu.id = i.customer_id
                 WHERE i.company_id = ?`;
    const binds: unknown[] = [user.company_id];

    if (status)      { query += ` AND i.status = ?`;      binds.push(status); }
    if (customer_id) { query += ` AND i.customer_id = ?`; binds.push(customer_id); }
    if (industry)    { query += ` AND i.industry = ?`;    binds.push(industry); }

    query += ` ORDER BY i.invoice_date DESC LIMIT 200`;

    const rows = await db.prepare(query).bind(...binds).all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch invoices' }, 500);
  }
});

finance.post('/invoices', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const body = await c.req.json();
    const parsed = InvoiceSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    await db
      .prepare(
        `INSERT INTO invoices (id, company_id, invoice_number, customer_id, industry,
           invoice_date, due_date, subtotal, tax_amount, total_amount, paid_amount,
           status, description, created_by, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, d.invoice_number, d.customer_id, d.industry,
        d.invoice_date, d.due_date ?? null, d.subtotal, d.tax_amount,
        d.total_amount, 0, 'draft', d.description ?? null, user.id, ts, ts,
      )
      .run();

    const row = await db.prepare(`SELECT * FROM invoices WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    return c.json({ success: false, error: 'Failed to create invoice' }, 500);
  }
});

// ── Payments ──────────────────────────────────────────────────────────────────

finance.get('/payments', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { status, payment_type } = c.req.query();

    let query = `SELECT * FROM payments WHERE company_id = ?`;
    const binds: unknown[] = [user.company_id];

    if (status)       { query += ` AND status = ?`;       binds.push(status); }
    if (payment_type) { query += ` AND payment_type = ?`; binds.push(payment_type); }

    query += ` ORDER BY created_at DESC LIMIT 200`;

    const rows = await db.prepare(query).bind(...binds).all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch payments' }, 500);
  }
});

finance.post('/payments', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const body = await c.req.json();
    const parsed = PaymentSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    // Idempotent: the same key from web and mobile (or a double tap / retry) returns the original payment.
    if (d.idempotency_key) {
      const prior = await db
        .prepare(`SELECT * FROM payments WHERE company_id = ? AND idempotency_key = ?`)
        .bind(user.company_id, d.idempotency_key).first();
      if (prior) return c.json({ success: true, data: prior, duplicate: true }, 200);
    }
    const id = generateId();
    const ts = now();

    await db
      .prepare(
        `INSERT INTO payments (id, company_id, payment_number, payment_type, industry,
           payee_type, payee_id, bank_account_id, payment_method, amount, payment_date,
           reference, description, status, idempotency_key, initiated_by, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, d.payment_number, d.payment_type, d.industry,
        d.payee_type ?? null, d.payee_id ?? null, d.bank_account_id ?? null,
        d.payment_method ?? null, d.amount, d.payment_date ?? null,
        d.reference ?? null, d.description ?? null, 'pending_approval',
        d.idempotency_key ?? null, user.id, ts, ts,
      )
      .run();

    // Create approval request
    const approvalId = generateId();
    await db
      .prepare(
        `INSERT INTO approval_requests (id, company_id, payment_id, status,
           required_approvals, current_approvals, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?)`,
      )
      .bind(approvalId, user.company_id, id, 'pending', 2, 0, ts, ts)
      .run();

    const row = await db.prepare(`SELECT * FROM payments WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    console.error('POST /payments error:', err);
    return c.json({ success: false, error: 'Failed to create payment' }, 500);
  }
});

finance.post('/payments/:id/approve', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const paymentId = c.req.param('id');
    const body = await c.req.json() as { vote: string; comment?: string };

    // Accept the web's 'approve'/'reject' as well as 'approved'/'rejected'.
    if (body.vote === 'approve') body.vote = 'approved';
    if (body.vote === 'reject') body.vote = 'rejected';
    if (!['approved', 'rejected'].includes(body.vote)) {
      return c.json({ success: false, error: 'vote must be "approved" or "rejected"' }, 400);
    }

    // Get partner_id
    if (!user.partner_id) {
      return c.json({ success: false, error: 'Only partners can vote on approvals' }, 403);
    }

    // Get approval request
    const approvalReq = await db
      .prepare(
        `SELECT * FROM approval_requests WHERE payment_id = ? AND company_id = ?`,
      )
      .bind(paymentId, user.company_id)
      .first<{ id: string; status: string; required_approvals: number; current_approvals: number }>();

    if (!approvalReq) return c.json({ success: false, error: 'Approval request not found' }, 404);
    if (approvalReq.status !== 'pending') {
      return c.json({ success: false, error: 'Approval request is already resolved' }, 400);
    }

    const ts = now();
    // Upsert vote
    await db
      .prepare(
        `INSERT INTO approval_votes (id, company_id, approval_request_id, partner_id, vote, comment, voted_at)
         VALUES (?,?,?,?,?,?,?)
         ON CONFLICT(approval_request_id, partner_id) DO UPDATE SET vote = excluded.vote, comment = excluded.comment, voted_at = excluded.voted_at`,
      )
      .bind(generateId(), user.company_id, approvalReq.id, user.partner_id, body.vote, body.comment ?? null, ts)
      .run();

    if (body.vote === 'rejected') {
      await db
        .prepare(
          `UPDATE approval_requests SET status = 'rejected', updated_at = ? WHERE id = ?`,
        )
        .bind(ts, approvalReq.id)
        .run();
      await db
        .prepare(`UPDATE payments SET status = 'rejected', updated_at = ? WHERE id = ?`)
        .bind(ts, paymentId)
        .run();
      return c.json({ success: true, message: 'Payment rejected' });
    }

    // Count approvals
    const countRow = await db
      .prepare(
        `SELECT COUNT(*) AS count FROM approval_votes WHERE approval_request_id = ? AND vote = 'approved'`,
      )
      .bind(approvalReq.id)
      .first<{ count: number }>();

    const approvalCount = countRow?.count ?? 0;

    if (approvalCount >= approvalReq.required_approvals) {
      await db
        .prepare(
          `UPDATE approval_requests SET status = 'fully_approved', current_approvals = ?, updated_at = ? WHERE id = ?`,
        )
        .bind(approvalCount, ts, approvalReq.id)
        .run();
      await db
        .prepare(`UPDATE payments SET status = 'approved', updated_at = ? WHERE id = ?`)
        .bind(ts, paymentId)
        .run();
      return c.json({ success: true, message: 'Payment fully approved' });
    } else {
      await db
        .prepare(
          `UPDATE approval_requests SET current_approvals = ?, updated_at = ? WHERE id = ?`,
        )
        .bind(approvalCount, ts, approvalReq.id)
        .run();
      return c.json({ success: true, message: `Vote recorded (${approvalCount}/${approvalReq.required_approvals} approvals)` });
    }
  } catch (err) {
    console.error('Approve payment error:', err);
    return c.json({ success: false, error: 'Failed to process approval vote' }, 500);
  }
});

// ── Accounts ──────────────────────────────────────────────────────────────────

finance.get('/accounts', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { account_type, industry, is_active } = c.req.query();

    let query = `SELECT * FROM accounts WHERE company_id = ?`;
    const binds: unknown[] = [user.company_id];

    if (account_type) { query += ` AND account_type = ?`; binds.push(account_type); }
    if (industry)     { query += ` AND industry = ?`;     binds.push(industry); }
    if (is_active !== undefined) { query += ` AND is_active = ?`; binds.push(is_active === 'true' ? 1 : 0); }

    query += ` ORDER BY code ASC`;

    const rows = await db.prepare(query).bind(...binds).all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch accounts' }, 500);
  }
});

// ── Balance Sheet ─────────────────────────────────────────────────────────────

finance.get('/balance-sheet', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const cid = user.company_id;

    const rows = await db
      .prepare(
        `SELECT
           a.account_type,
           a.code,
           a.name,
           COALESCE(SUM(jl.debit - jl.credit), 0) AS balance
         FROM accounts a
         LEFT JOIN journal_lines jl ON jl.account_id = a.id
         LEFT JOIN journal_entries je ON je.id = jl.journal_entry_id AND je.status = 'posted'
         WHERE a.company_id = ?
           AND a.account_type IN ('asset', 'liability', 'equity')
         GROUP BY a.id, a.account_type, a.code, a.name
         ORDER BY a.code ASC`,
      )
      .bind(cid)
      .all<{ account_type: string; code: string; name: string; balance: number }>();

    const assets = rows.results.filter((r) => r.account_type === 'asset');
    const liabilities = rows.results.filter((r) => r.account_type === 'liability');
    const equity = rows.results.filter((r) => r.account_type === 'equity');

    const totalAssets = assets.reduce((s, r) => s + r.balance, 0);
    const totalLiabilities = liabilities.reduce((s, r) => s + Math.abs(r.balance), 0);
    const totalEquity = equity.reduce((s, r) => s + Math.abs(r.balance), 0);

    return c.json({
      success: true,
      data: {
        assets,
        liabilities,
        equity,
        totals: { assets: totalAssets, liabilities: totalLiabilities, equity: totalEquity },
      },
    });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to generate balance sheet' }, 500);
  }
});

// ── P&L ───────────────────────────────────────────────────────────────────────

finance.get('/pl', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const cid = user.company_id;
    const { from, to, industry } = c.req.query();

    let query = `
      SELECT
        a.account_type,
        a.industry,
        a.code,
        a.name,
        COALESCE(SUM(CASE WHEN a.account_type = 'revenue' THEN jl.credit - jl.debit ELSE jl.debit - jl.credit END), 0) AS amount
      FROM accounts a
      LEFT JOIN journal_lines jl ON jl.account_id = a.id
      LEFT JOIN journal_entries je ON je.id = jl.journal_entry_id AND je.status = 'posted'
      WHERE a.company_id = ?
        AND a.account_type IN ('revenue', 'expense')`;
    const binds: unknown[] = [cid];

    if (from)     { query += ` AND je.entry_date >= ?`; binds.push(from); }
    if (to)       { query += ` AND je.entry_date <= ?`; binds.push(to); }
    if (industry) { query += ` AND a.industry = ?`;     binds.push(industry); }

    query += ` GROUP BY a.id, a.account_type, a.industry, a.code, a.name ORDER BY a.code ASC`;

    const rows = await db
      .prepare(query)
      .bind(...binds)
      .all<{ account_type: string; industry: string; code: string; name: string; amount: number }>();

    const revenues = rows.results.filter((r) => r.account_type === 'revenue');
    const expenses = rows.results.filter((r) => r.account_type === 'expense');
    const totalRevenue = revenues.reduce((s, r) => s + r.amount, 0);
    const totalExpenses = expenses.reduce((s, r) => s + r.amount, 0);

    return c.json({
      success: true,
      data: {
        revenues,
        expenses,
        totals: {
          revenue: totalRevenue,
          expenses: totalExpenses,
          net_profit: totalRevenue - totalExpenses,
        },
      },
    });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to generate P&L' }, 500);
  }
});

// ── Parties & bank accounts (company scoped) ─────────────────────────────────

const PartySchema = z.object({
  name: z.string().trim().min(1),
  code: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().optional(),
  address: z.string().optional(),
  gst_number: z.string().optional(),
  industry: z.enum(['dairy', 'poultry', 'paper', 'shared']).optional(),
  category: z.string().optional(),
  opening_balance: z.number().optional(),
  notes: z.string().optional(),
});

for (const [path, table, label] of [['suppliers', 'suppliers', 'supplier'], ['customers', 'customers', 'customer']] as const) {
  finance.get(`/${path}`, async (c) => {
    try {
      const user = c.get('user');
      const rows = await c.env.DB
        .prepare(`SELECT * FROM ${table} WHERE company_id = ? AND deleted_at IS NULL AND is_active = 1 ORDER BY name LIMIT 500`)
        .bind(user.company_id).all();
      return c.json({ success: true, data: rows.results });
    } catch {
      return c.json({ success: false, error: `Failed to fetch ${path}` }, 500);
    }
  });

  finance.post(`/${path}`, async (c) => {
    try {
      const user = c.get('user');
      let body: unknown;
      try { body = await c.req.json(); } catch { return c.json({ success: false, error: 'Invalid JSON body' }, 400); }
      const parsed = PartySchema.safeParse(body);
      if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 422);
      const d = parsed.data;
      const dup = await c.env.DB
        .prepare(`SELECT id FROM ${table} WHERE company_id = ? AND lower(name) = lower(?) AND deleted_at IS NULL`)
        .bind(user.company_id, d.name).first();
      if (dup) return c.json({ success: false, error: `A ${label} with this name already exists` }, 409);
      const id = generateId();
      const ts = now();
      await c.env.DB
        .prepare(
          `INSERT INTO ${table} (id, company_id, name, code, phone, email, address, gst_number, industry, category, opening_balance, notes, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(id, user.company_id, d.name, d.code ?? null, d.phone ?? null, d.email ?? null, d.address ?? null,
          d.gst_number ?? null, d.industry ?? 'shared', d.category ?? null, d.opening_balance ?? 0, d.notes ?? null, ts, ts)
        .run();
      const row = await c.env.DB.prepare(`SELECT * FROM ${table} WHERE id = ? AND company_id = ?`).bind(id, user.company_id).first();
      return c.json({ success: true, data: row }, 201);
    } catch {
      return c.json({ success: false, error: `Failed to create ${label}` }, 500);
    }
  });
}

const BankAccountSchema = z.object({
  name: z.string().trim().min(1),
  account_number: z.string().optional(),
  bank_name: z.string().optional(),
  branch: z.string().optional(),
  ifsc_code: z.string().optional(),
  account_type: z.string().optional(),
  opening_balance: z.coerce.number().optional(),
});

finance.get('/bank-accounts', async (c) => {
  try {
    const user = c.get('user');
    const rows = await c.env.DB
      .prepare(`SELECT * FROM bank_accounts WHERE company_id = ? AND is_active = 1 ORDER BY name`)
      .bind(user.company_id).all();
    return c.json({ success: true, data: rows.results });
  } catch {
    return c.json({ success: false, error: 'Failed to fetch bank accounts' }, 500);
  }
});

finance.post('/bank-accounts', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    let body: unknown;
    try { body = await c.req.json(); } catch { return c.json({ success: false, error: 'Invalid JSON body' }, 400); }
    const parsed = BankAccountSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 422);
    const d = parsed.data;
    const id = generateId();
    const accountId = generateId();
    const ts = now();
    const code = `BANK-${id.slice(0, 6).toUpperCase()}`;
    // Every bank account needs a ledger account; create both atomically.
    await db.batch([
      db.prepare(
        `INSERT INTO accounts (id, company_id, code, name, account_type, industry, is_bank, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'asset', 'shared', 1, ?, ?)`,
      ).bind(accountId, user.company_id, code, d.name, ts, ts),
      db.prepare(
        `INSERT INTO bank_accounts (id, company_id, account_id, name, account_number, bank_name, branch, ifsc_code, account_type, opening_balance, current_balance, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(id, user.company_id, accountId, d.name, d.account_number ?? null, d.bank_name ?? null, d.branch ?? null,
        d.ifsc_code ?? null, d.account_type ?? 'current', d.opening_balance ?? 0, d.opening_balance ?? 0, ts, ts),
    ]);
    const row = await db.prepare(`SELECT * FROM bank_accounts WHERE id = ? AND company_id = ?`).bind(id, user.company_id).first();
    return c.json({ success: true, data: row }, 201);
  } catch {
    return c.json({ success: false, error: 'Failed to create bank account' }, 500);
  }
});

finance.patch('/bills/:id/approve', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const id = c.req.param('id');
    const bill = await db.prepare(`SELECT id, status FROM bills WHERE id = ? AND company_id = ?`).bind(id, user.company_id).first<{ id: string; status: string }>();
    if (!bill) return c.json({ success: false, error: 'Bill not found' }, 404);
    if (!['draft', 'pending'].includes(bill.status)) {
      return c.json({ success: false, error: `Bill is already ${bill.status}` }, 409);
    }
    await db.prepare(`UPDATE bills SET status = 'approved', updated_at = ? WHERE id = ? AND company_id = ?`).bind(now(), id, user.company_id).run();
    const row = await db.prepare(`SELECT * FROM bills WHERE id = ? AND company_id = ?`).bind(id, user.company_id).first();
    return c.json({ success: true, data: row });
  } catch {
    return c.json({ success: false, error: 'Failed to approve bill' }, 500);
  }
});


export default finance;
