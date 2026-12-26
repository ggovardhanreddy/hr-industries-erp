import { Hono } from 'hono';
import { z } from 'zod';
import { type Env, generateId, now, today } from '../lib/db';
import { authMiddleware } from '../middleware/auth';

const employees = new Hono<Env>();
employees.use('*', authMiddleware);

// ── Zod Schemas ────────────────────────────────────────────────────────────────

const EmployeeSchema = z.object({
  employee_code: z.string().min(1),
  full_name: z.string().min(1),
  phone: z.string().optional(),
  email: z.string().email().optional().or(z.literal('')),
  address: z.string().optional(),
  date_of_birth: z.string().optional(),
  gender: z.enum(['male', 'female', 'other']).optional(),
  joining_date: z.string().min(1),
  department: z.string().optional(),
  designation: z.string().optional(),
  industry: z.enum(['dairy', 'poultry', 'paper', 'shared']).optional(),
  employment_type: z.enum(['permanent', 'contract', 'daily_wage', 'casual']).optional(),
  salary_type: z.enum(['monthly', 'daily', 'weekly']).optional(),
  base_salary: z.number().nonnegative().optional(),
  bank_name: z.string().optional(),
  bank_account: z.string().optional(),
  ifsc_code: z.string().optional(),
  status: z.enum(['active', 'inactive', 'terminated']).optional(),
  notes: z.string().optional(),
  photo_url: z.string().url().optional().or(z.literal('')),
});

const AttendanceSchema = z.object({
  date: z.string().min(1),
  status: z.enum(['present', 'absent', 'half_day', 'leave', 'holiday', 'off']),
  check_in: z.string().optional(),
  check_out: z.string().optional(),
  hours_worked: z.number().nonnegative().optional(),
  overtime_hours: z.number().nonnegative().optional(),
  notes: z.string().optional(),
});

const BulkAttendanceSchema = z.object({
  date: z.string().min(1),
  default_status: z.enum(['present', 'absent']),
});

const SalaryPaymentSchema = z.object({
  payment_month: z.string().regex(/^\d{4}-\d{2}$/),
  payment_date: z.string().min(1),
  basic_salary: z.number().nonnegative(),
  allowances: z.number().nonnegative().optional().default(0),
  deductions: z.number().nonnegative().optional().default(0),
  advance_deducted: z.number().nonnegative().optional().default(0),
  net_salary: z.number(),
  payment_method: z.string().optional(),
  status: z.enum(['draft', 'paid', 'cancelled']).optional().default('draft'),
  notes: z.string().optional(),
});

const SalaryUpdateSchema = z.object({
  payment_date: z.string().optional(),
  basic_salary: z.number().nonnegative().optional(),
  allowances: z.number().nonnegative().optional(),
  deductions: z.number().nonnegative().optional(),
  advance_deducted: z.number().nonnegative().optional(),
  net_salary: z.number().optional(),
  payment_method: z.string().optional(),
  status: z.enum(['draft', 'paid', 'cancelled']).optional(),
  notes: z.string().optional(),
});

const AdvanceSchema = z.object({
  advance_date: z.string().min(1),
  amount: z.number().positive(),
  reason: z.string().optional(),
  notes: z.string().optional(),
});

// ── Summary ───────────────────────────────────────────────────────────────────
// NOTE: /summary must be declared BEFORE /:id to avoid route conflict

employees.get('/summary', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;

    const totals = await db
      .prepare(
        `SELECT
           COUNT(*) AS total_employees,
           SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active_employees,
           SUM(CASE WHEN industry = 'dairy'   AND status = 'active' THEN 1 ELSE 0 END) AS dairy,
           SUM(CASE WHEN industry = 'poultry' AND status = 'active' THEN 1 ELSE 0 END) AS poultry,
           SUM(CASE WHEN industry = 'paper'   AND status = 'active' THEN 1 ELSE 0 END) AS paper,
           SUM(CASE WHEN industry = 'shared'  AND status = 'active' THEN 1 ELSE 0 END) AS shared
         FROM employees
         WHERE company_id = ? AND deleted_at IS NULL`,
      )
      .bind(user.company_id)
      .first<Record<string, number>>();

    return c.json({
      success: true,
      data: {
        total_employees: totals?.total_employees ?? 0,
        active_employees: totals?.active_employees ?? 0,
        by_industry: {
          dairy: totals?.dairy ?? 0,
          poultry: totals?.poultry ?? 0,
          paper: totals?.paper ?? 0,
          shared: totals?.shared ?? 0,
        },
      },
    });
  } catch (err) {
    console.error('GET /employees/summary error:', err);
    return c.json({ success: false, error: 'Failed to fetch summary' }, 500);
  }
});

// ── Today's Attendance (before /:id) ─────────────────────────────────────────

employees.get('/attendance/today', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const dateStr = today();

    const rows = await db
      .prepare(
        `SELECT
           e.id AS employee_id, e.employee_code, e.full_name, e.department,
           e.designation, e.industry,
           a.id AS attendance_id, a.status, a.check_in, a.check_out,
           a.hours_worked, a.overtime_hours, a.notes
         FROM employees e
         LEFT JOIN attendance a
           ON a.employee_id = e.id
           AND a.company_id = e.company_id
           AND a.date = ?
         WHERE e.company_id = ?
           AND e.status = 'active'
           AND e.deleted_at IS NULL
         ORDER BY e.full_name ASC`,
      )
      .bind(dateStr, user.company_id)
      .all<Record<string, unknown>>();

    return c.json({ success: true, data: rows.results, date: dateStr });
  } catch (err) {
    console.error('GET /attendance/today error:', err);
    return c.json({ success: false, error: "Failed to fetch today's attendance" }, 500);
  }
});

// ── Bulk Attendance ───────────────────────────────────────────────────────────

employees.post('/attendance/bulk', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const body = await c.req.json();
    const parsed = BulkAttendanceSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const { date, default_status } = parsed.data;
    const ts = now();

    // Find active employees not yet marked for this date
    const existing = await db
      .prepare(
        `SELECT employee_id FROM attendance
         WHERE company_id = ? AND date = ?`,
      )
      .bind(user.company_id, date)
      .all<{ employee_id: string }>();

    const markedIds = new Set(existing.results.map((r) => r.employee_id));

    const activeEmployees = await db
      .prepare(
        `SELECT id FROM employees
         WHERE company_id = ? AND status = 'active' AND deleted_at IS NULL`,
      )
      .bind(user.company_id)
      .all<{ id: string }>();

    const toInsert = activeEmployees.results.filter((e) => !markedIds.has(e.id));

    let inserted = 0;
    for (const emp of toInsert) {
      const id = generateId();
      await db
        .prepare(
          `INSERT INTO attendance (id, company_id, employee_id, date, status, created_at)
           VALUES (?,?,?,?,?,?)`,
        )
        .bind(id, user.company_id, emp.id, date, default_status, ts)
        .run();
      inserted++;
    }

    return c.json({
      success: true,
      data: { inserted, skipped: markedIds.size, date },
    });
  } catch (err) {
    console.error('POST /attendance/bulk error:', err);
    return c.json({ success: false, error: 'Failed to bulk mark attendance' }, 500);
  }
});

// ── Employees CRUD ────────────────────────────────────────────────────────────

employees.get('/', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { status, industry, department } = c.req.query();

    let query = `SELECT * FROM employees WHERE company_id = ? AND deleted_at IS NULL`;
    const binds: unknown[] = [user.company_id];

    if (status) {
      query += ` AND status = ?`;
      binds.push(status);
    }
    if (industry) {
      query += ` AND industry = ?`;
      binds.push(industry);
    }
    if (department) {
      query += ` AND department = ?`;
      binds.push(department);
    }
    query += ` ORDER BY full_name ASC`;

    const rows = await db.prepare(query).bind(...binds).all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results, count: rows.results.length });
  } catch (err) {
    console.error('GET /employees error:', err);
    return c.json({ success: false, error: 'Failed to fetch employees' }, 500);
  }
});

employees.post('/', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const body = await c.req.json();
    const parsed = EmployeeSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    await db
      .prepare(
        `INSERT INTO employees (
           id, company_id, employee_code, full_name, phone, email, address,
           date_of_birth, gender, joining_date, department, designation,
           industry, employment_type, salary_type, base_salary,
           bank_name, bank_account, ifsc_code, status, notes, photo_url,
           created_at, updated_at
         ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id,
        d.employee_code, d.full_name,
        d.phone ?? null, d.email || null, d.address ?? null,
        d.date_of_birth ?? null, d.gender ?? null, d.joining_date,
        d.department ?? null, d.designation ?? null,
        d.industry ?? 'shared', d.employment_type ?? 'permanent', d.salary_type ?? 'monthly',
        d.base_salary ?? 0,
        d.bank_name ?? null, d.bank_account ?? null, d.ifsc_code ?? null,
        d.status ?? 'active', d.notes ?? null, d.photo_url || null,
        ts, ts,
      )
      .run();

    const row = await db.prepare(`SELECT * FROM employees WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    console.error('POST /employees error:', err);
    return c.json({ success: false, error: 'Failed to create employee' }, 500);
  }
});

employees.get('/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const row = await db
      .prepare(`SELECT * FROM employees WHERE id = ? AND company_id = ? AND deleted_at IS NULL`)
      .bind(c.req.param('id'), user.company_id)
      .first();
    if (!row) return c.json({ success: false, error: 'Employee not found' }, 404);
    return c.json({ success: true, data: row });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch employee' }, 500);
  }
});

employees.patch('/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const id = c.req.param('id');
    const body = await c.req.json();
    const parsed = EmployeeSchema.partial().safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const ts = now();
    const fields: string[] = [];
    const vals: unknown[] = [];

    for (const [k, v] of Object.entries(d)) {
      if (v !== undefined) {
        fields.push(`${k} = ?`);
        vals.push(v === '' ? null : v);
      }
    }
    if (fields.length === 0) return c.json({ success: false, error: 'No fields to update' }, 400);

    fields.push('updated_at = ?');
    vals.push(ts, id, user.company_id);

    await db
      .prepare(`UPDATE employees SET ${fields.join(', ')} WHERE id = ? AND company_id = ?`)
      .bind(...vals)
      .run();

    const row = await db.prepare(`SELECT * FROM employees WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to update employee' }, 500);
  }
});

employees.delete('/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const id = c.req.param('id');
    const ts = now();
    await db
      .prepare(
        `UPDATE employees SET deleted_at = ?, status = 'terminated', updated_at = ?
         WHERE id = ? AND company_id = ?`,
      )
      .bind(ts, ts, id, user.company_id)
      .run();
    return c.json({ success: true, message: 'Employee soft-deleted' });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to delete employee' }, 500);
  }
});

// ── Attendance per Employee ───────────────────────────────────────────────────

employees.get('/:id/attendance', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const employeeId = c.req.param('id');
    const { month } = c.req.query(); // YYYY-MM

    let query = `SELECT * FROM attendance WHERE company_id = ? AND employee_id = ?`;
    const binds: unknown[] = [user.company_id, employeeId];

    if (month) {
      query += ` AND date LIKE ?`;
      binds.push(`${month}%`);
    }
    query += ` ORDER BY date DESC`;

    const rows = await db.prepare(query).bind(...binds).all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch attendance' }, 500);
  }
});

employees.post('/:id/attendance', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const employeeId = c.req.param('id');
    const body = await c.req.json();
    const parsed = AttendanceSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    await db
      .prepare(
        `INSERT INTO attendance (id, company_id, employee_id, date, status,
           check_in, check_out, hours_worked, overtime_hours, notes, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, employeeId, d.date, d.status,
        d.check_in ?? null, d.check_out ?? null,
        d.hours_worked ?? null, d.overtime_hours ?? null,
        d.notes ?? null, ts,
      )
      .run();

    const row = await db.prepare(`SELECT * FROM attendance WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    return c.json({ success: false, error: 'Failed to record attendance' }, 500);
  }
});

// ── Salary Payments per Employee ──────────────────────────────────────────────

employees.get('/:id/salary', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const employeeId = c.req.param('id');

    const rows = await db
      .prepare(
        `SELECT * FROM salary_payments
         WHERE company_id = ? AND employee_id = ?
         ORDER BY payment_month DESC`,
      )
      .bind(user.company_id, employeeId)
      .all<Record<string, unknown>>();

    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch salary payments' }, 500);
  }
});

employees.post('/:id/salary', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const employeeId = c.req.param('id');
    const body = await c.req.json();
    const parsed = SalaryPaymentSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    await db
      .prepare(
        `INSERT INTO salary_payments (
           id, company_id, employee_id, payment_month, payment_date,
           basic_salary, allowances, deductions, advance_deducted,
           net_salary, payment_method, status, notes, created_at
         ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, employeeId,
        d.payment_month, d.payment_date,
        d.basic_salary, d.allowances, d.deductions, d.advance_deducted,
        d.net_salary, d.payment_method ?? null, d.status, d.notes ?? null, ts,
      )
      .run();

    const row = await db.prepare(`SELECT * FROM salary_payments WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    return c.json({ success: false, error: 'Failed to create salary payment' }, 500);
  }
});

// ── Salary Payment update (standalone route) ──────────────────────────────────

employees.patch('/salary/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const id = c.req.param('id');
    const body = await c.req.json();
    const parsed = SalaryUpdateSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const fields: string[] = [];
    const vals: unknown[] = [];

    for (const [k, v] of Object.entries(d)) {
      if (v !== undefined) {
        fields.push(`${k} = ?`);
        vals.push(v);
      }
    }
    if (fields.length === 0) return c.json({ success: false, error: 'No fields to update' }, 400);

    vals.push(id, user.company_id);

    await db
      .prepare(`UPDATE salary_payments SET ${fields.join(', ')} WHERE id = ? AND company_id = ?`)
      .bind(...vals)
      .run();

    const row = await db.prepare(`SELECT * FROM salary_payments WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to update salary payment' }, 500);
  }
});

// ── Advances per Employee ─────────────────────────────────────────────────────

employees.get('/:id/advances', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const employeeId = c.req.param('id');

    const rows = await db
      .prepare(
        `SELECT * FROM salary_advances
         WHERE company_id = ? AND employee_id = ?
         ORDER BY advance_date DESC`,
      )
      .bind(user.company_id, employeeId)
      .all<Record<string, unknown>>();

    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch advances' }, 500);
  }
});

employees.post('/:id/advances', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const employeeId = c.req.param('id');
    const body = await c.req.json();
    const parsed = AdvanceSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    await db
      .prepare(
        `INSERT INTO salary_advances (
           id, company_id, employee_id, advance_date, amount,
           reason, recovered_amount, status, notes, created_at
         ) VALUES (?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, employeeId,
        d.advance_date, d.amount,
        d.reason ?? null, 0, 'active', d.notes ?? null, ts,
      )
      .run();

    const row = await db.prepare(`SELECT * FROM salary_advances WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    return c.json({ success: false, error: 'Failed to create advance' }, 500);
  }
});

export default employees;
