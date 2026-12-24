import { Hono } from 'hono';
import { type Env } from '../lib/db';
import { authMiddleware } from '../middleware/auth';

const dashboard = new Hono<Env>();
dashboard.use('*', authMiddleware);

/** GET /summary — total revenue, expenses, cash balance, pending approvals, overdue tasks */
dashboard.get('/summary', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const cid = user.company_id;

    // Revenue: sum of posted journal lines where account is revenue type
    const revenueRow = await db
      .prepare(
        `SELECT COALESCE(SUM(jl.credit - jl.debit), 0) AS total
         FROM journal_lines jl
         JOIN accounts a ON a.id = jl.account_id
         JOIN journal_entries je ON je.id = jl.journal_entry_id
         WHERE je.company_id = ? AND je.status = 'posted' AND a.account_type = 'revenue'`,
      )
      .bind(cid)
      .first<{ total: number }>();

    // Expenses
    const expenseRow = await db
      .prepare(
        `SELECT COALESCE(SUM(jl.debit - jl.credit), 0) AS total
         FROM journal_lines jl
         JOIN accounts a ON a.id = jl.account_id
         JOIN journal_entries je ON je.id = jl.journal_entry_id
         WHERE je.company_id = ? AND je.status = 'posted' AND a.account_type = 'expense'`,
      )
      .bind(cid)
      .first<{ total: number }>();

    // Cash balance: sum of cash accounts
    const cashRow = await db
      .prepare(
        `SELECT COALESCE(SUM(jl.debit - jl.credit), 0) AS balance
         FROM journal_lines jl
         JOIN accounts a ON a.id = jl.account_id
         JOIN journal_entries je ON je.id = jl.journal_entry_id
         WHERE je.company_id = ? AND je.status = 'posted'
           AND (a.is_cash = 1 OR a.is_bank = 1)`,
      )
      .bind(cid)
      .first<{ balance: number }>();

    // Pending approvals
    const approvalsRow = await db
      .prepare(
        `SELECT COUNT(*) AS count FROM approval_requests
         WHERE company_id = ? AND status = 'pending'`,
      )
      .bind(cid)
      .first<{ count: number }>();

    // Overdue tasks
    const tasksRow = await db
      .prepare(
        `SELECT COUNT(*) AS count FROM tasks
         WHERE company_id = ? AND status NOT IN ('completed','rejected')
           AND due_time < datetime('now')`,
      )
      .bind(cid)
      .first<{ count: number }>();

    return c.json({
      success: true,
      data: {
        total_revenue: revenueRow?.total ?? 0,
        total_expenses: expenseRow?.total ?? 0,
        cash_balance: cashRow?.balance ?? 0,
        pending_approvals: approvalsRow?.count ?? 0,
        overdue_tasks: tasksRow?.count ?? 0,
      },
    });
  } catch (err) {
    console.error('Dashboard summary error:', err);
    return c.json({ success: false, error: 'Failed to load summary' }, 500);
  }
});

/** GET /industry/:industry — revenue+expenses for dairy|poultry|paper */
dashboard.get('/industry/:industry', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const cid = user.company_id;
    const industry = c.req.param('industry');

    if (!['dairy', 'poultry', 'paper'].includes(industry)) {
      return c.json({ success: false, error: 'Invalid industry. Use: dairy, poultry, paper' }, 400);
    }

    const revenueRow = await db
      .prepare(
        `SELECT COALESCE(SUM(jl.credit - jl.debit), 0) AS total
         FROM journal_lines jl
         JOIN accounts a ON a.id = jl.account_id
         JOIN journal_entries je ON je.id = jl.journal_entry_id
         WHERE je.company_id = ? AND je.status = 'posted'
           AND a.account_type = 'revenue' AND je.industry = ?`,
      )
      .bind(cid, industry)
      .first<{ total: number }>();

    const expenseRow = await db
      .prepare(
        `SELECT COALESCE(SUM(jl.debit - jl.credit), 0) AS total
         FROM journal_lines jl
         JOIN accounts a ON a.id = jl.account_id
         JOIN journal_entries je ON je.id = jl.journal_entry_id
         WHERE je.company_id = ? AND je.status = 'posted'
           AND a.account_type = 'expense' AND je.industry = ?`,
      )
      .bind(cid, industry)
      .first<{ total: number }>();

    return c.json({
      success: true,
      data: {
        industry,
        revenue: revenueRow?.total ?? 0,
        expenses: expenseRow?.total ?? 0,
        profit: (revenueRow?.total ?? 0) - (expenseRow?.total ?? 0),
      },
    });
  } catch (err) {
    console.error('Dashboard industry error:', err);
    return c.json({ success: false, error: 'Failed to load industry data' }, 500);
  }
});

/** GET /monthly — last 6 months revenue+expenses */
dashboard.get('/monthly', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const cid = user.company_id;

    const rows = await db
      .prepare(
        `SELECT
           strftime('%Y-%m', je.entry_date) AS month,
           COALESCE(SUM(CASE WHEN a.account_type = 'revenue' THEN jl.credit - jl.debit ELSE 0 END), 0) AS revenue,
           COALESCE(SUM(CASE WHEN a.account_type = 'expense' THEN jl.debit - jl.credit ELSE 0 END), 0) AS expenses
         FROM journal_lines jl
         JOIN accounts a ON a.id = jl.account_id
         JOIN journal_entries je ON je.id = jl.journal_entry_id
         WHERE je.company_id = ?
           AND je.status = 'posted'
           AND je.entry_date >= date('now', '-6 months')
         GROUP BY strftime('%Y-%m', je.entry_date)
         ORDER BY month ASC`,
      )
      .bind(cid)
      .all<{ month: string; revenue: number; expenses: number }>();

    return c.json({ success: true, data: rows.results });
  } catch (err) {
    console.error('Dashboard monthly error:', err);
    return c.json({ success: false, error: 'Failed to load monthly data' }, 500);
  }
});

export default dashboard;
