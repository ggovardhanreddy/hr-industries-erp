-- ============================================================
-- HR Industries ERP
-- Migration 004: Database Functions and Triggers
-- ============================================================

-- ============================================================
-- AUDIT TRIGGER FUNCTION
-- ============================================================

CREATE OR REPLACE FUNCTION fn_audit_trigger()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_partner_name TEXT;
BEGIN
  -- Try to get partner name
  SELECT name INTO v_partner_name
  FROM partners
  WHERE user_id = auth.uid()
  LIMIT 1;

  INSERT INTO audit_logs (
    company_id,
    user_id,
    partner_name,
    table_name,
    record_id,
    action,
    old_data,
    new_data
  )
  VALUES (
    COALESCE(NEW.company_id, OLD.company_id),
    auth.uid(),
    v_partner_name,
    TG_TABLE_NAME,
    COALESCE(NEW.id, OLD.id),
    TG_OP,
    CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN to_jsonb(OLD) END,
    CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN to_jsonb(NEW) END
  );

  RETURN COALESCE(NEW, OLD);
END;
$$;

-- Apply audit triggers to financial tables
CREATE TRIGGER audit_journal_entries
  AFTER INSERT OR UPDATE OR DELETE ON journal_entries
  FOR EACH ROW EXECUTE FUNCTION fn_audit_trigger();

CREATE TRIGGER audit_payments
  AFTER INSERT OR UPDATE OR DELETE ON payments
  FOR EACH ROW EXECUTE FUNCTION fn_audit_trigger();

CREATE TRIGGER audit_bills
  AFTER INSERT OR UPDATE OR DELETE ON bills
  FOR EACH ROW EXECUTE FUNCTION fn_audit_trigger();

CREATE TRIGGER audit_invoices
  AFTER INSERT OR UPDATE OR DELETE ON invoices
  FOR EACH ROW EXECUTE FUNCTION fn_audit_trigger();

CREATE TRIGGER audit_approval_votes
  AFTER INSERT OR UPDATE OR DELETE ON approval_votes
  FOR EACH ROW EXECUTE FUNCTION fn_audit_trigger();

CREATE TRIGGER audit_partners
  AFTER INSERT OR UPDATE OR DELETE ON partners
  FOR EACH ROW EXECUTE FUNCTION fn_audit_trigger();

-- ============================================================
-- UPDATED_AT TRIGGER
-- ============================================================

CREATE OR REPLACE FUNCTION fn_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- Apply to all tables with updated_at
DO $$
DECLARE
  t TEXT;
  tables TEXT[] := ARRAY[
    'companies', 'partners', 'accounts', 'journal_entries',
    'suppliers', 'customers', 'bills', 'invoices',
    'bank_accounts', 'payments', 'approval_requests',
    'cows', 'poultry_batches', 'paper_machines',
    'inventory_items', 'tasks', 'machine_maintenance'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format(
      'CREATE TRIGGER set_updated_at_%s
       BEFORE UPDATE ON %I
       FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at()',
      t, t
    );
  END LOOP;
END $$;

-- ============================================================
-- BILL STATUS AUTO-UPDATE
-- ============================================================

CREATE OR REPLACE FUNCTION fn_update_bill_status()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.paid_amount = 0 THEN
    -- Don't change status back to draft
    NULL;
  ELSIF NEW.paid_amount >= NEW.total_amount THEN
    NEW.status = 'paid';
  ELSIF NEW.paid_amount > 0 THEN
    NEW.status = 'partial';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER update_bill_status
  BEFORE UPDATE OF paid_amount ON bills
  FOR EACH ROW
  WHEN (NEW.paid_amount IS DISTINCT FROM OLD.paid_amount)
  EXECUTE FUNCTION fn_update_bill_status();

CREATE TRIGGER update_invoice_status
  BEFORE UPDATE OF paid_amount ON invoices
  FOR EACH ROW
  WHEN (NEW.paid_amount IS DISTINCT FROM OLD.paid_amount)
  EXECUTE FUNCTION fn_update_bill_status();

-- ============================================================
-- SEQUENCE GENERATORS
-- ============================================================

CREATE SEQUENCE IF NOT EXISTS seq_journal_entry_no START 1;
CREATE SEQUENCE IF NOT EXISTS seq_payment_no START 1;
CREATE SEQUENCE IF NOT EXISTS seq_bill_no START 1;
CREATE SEQUENCE IF NOT EXISTS seq_invoice_no START 1;

CREATE OR REPLACE FUNCTION generate_entry_number(prefix TEXT)
RETURNS TEXT
LANGUAGE sql
AS $$
  SELECT prefix || '-' || TO_CHAR(NOW(), 'YYYY') || '-' ||
         LPAD(nextval('seq_journal_entry_no')::TEXT, 6, '0');
$$;

CREATE OR REPLACE FUNCTION generate_payment_number()
RETURNS TEXT
LANGUAGE sql
AS $$
  SELECT 'PAY-' || TO_CHAR(NOW(), 'YYYY') || '-' ||
         LPAD(nextval('seq_payment_no')::TEXT, 6, '0');
$$;

CREATE OR REPLACE FUNCTION generate_bill_number()
RETURNS TEXT
LANGUAGE sql
AS $$
  SELECT 'BILL-' || TO_CHAR(NOW(), 'YYYY') || '-' ||
         LPAD(nextval('seq_bill_no')::TEXT, 6, '0');
$$;

CREATE OR REPLACE FUNCTION generate_invoice_number()
RETURNS TEXT
LANGUAGE sql
AS $$
  SELECT 'INV-' || TO_CHAR(NOW(), 'YYYY') || '-' ||
         LPAD(nextval('seq_invoice_no')::TEXT, 6, '0');
$$;

-- ============================================================
-- DASHBOARD SUMMARY FUNCTION
-- ============================================================

CREATE OR REPLACE FUNCTION get_dashboard_summary(p_company_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_fy_start DATE;
  v_result JSONB;
BEGIN
  -- Get financial year start
  SELECT
    CASE
      WHEN financial_year_start <= EXTRACT(MONTH FROM NOW())
      THEN DATE_TRUNC('year', NOW()) + MAKE_INTERVAL(months := financial_year_start - 1)
      ELSE DATE_TRUNC('year', NOW()) - INTERVAL '1 year' + MAKE_INTERVAL(months := financial_year_start - 1)
    END
  INTO v_fy_start
  FROM companies WHERE id = p_company_id;

  SELECT jsonb_build_object(
    'total_revenue',      COALESCE((
      SELECT SUM(jl.credit)
      FROM journal_lines jl
      JOIN journal_entries je ON je.id = jl.journal_entry_id
      JOIN accounts a ON a.id = jl.account_id
      WHERE je.company_id = p_company_id
        AND je.status = 'posted'
        AND je.entry_date >= v_fy_start
        AND a.account_type = 'revenue'
    ), 0),
    'total_expenses',     COALESCE((
      SELECT SUM(jl.debit)
      FROM journal_lines jl
      JOIN journal_entries je ON je.id = jl.journal_entry_id
      JOIN accounts a ON a.id = jl.account_id
      WHERE je.company_id = p_company_id
        AND je.status = 'posted'
        AND je.entry_date >= v_fy_start
        AND a.account_type = 'expense'
    ), 0),
    'cash_balance',       COALESCE((
      SELECT SUM(current_balance)
      FROM bank_accounts
      WHERE company_id = p_company_id AND is_active = true
    ), 0),
    'receivables',        COALESCE((
      SELECT SUM(outstanding)
      FROM invoices
      WHERE company_id = p_company_id
        AND status NOT IN ('paid', 'cancelled')
    ), 0),
    'payables',           COALESCE((
      SELECT SUM(outstanding)
      FROM bills
      WHERE company_id = p_company_id
        AND status NOT IN ('paid', 'cancelled')
    ), 0),
    'pending_approvals',  COALESCE((
      SELECT COUNT(*)
      FROM payments
      WHERE company_id = p_company_id
        AND status = 'pending_approval'
    ), 0),
    'bills_due',          COALESCE((
      SELECT COUNT(*)
      FROM bills
      WHERE company_id = p_company_id
        AND due_date <= NOW()
        AND status NOT IN ('paid', 'cancelled')
    ), 0)
  ) INTO v_result;

  -- Calculate net profit
  v_result = v_result || jsonb_build_object(
    'net_profit', (v_result->>'total_revenue')::NUMERIC - (v_result->>'total_expenses')::NUMERIC
  );

  RETURN v_result;
END;
$$;

-- ============================================================
-- INDUSTRY SUMMARY FUNCTION
-- ============================================================

CREATE OR REPLACE FUNCTION get_industry_summary(p_company_id UUID, p_industry industry_type)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_fy_start DATE;
  v_revenue NUMERIC;
  v_expenses NUMERIC;
BEGIN
  SELECT
    CASE
      WHEN financial_year_start <= EXTRACT(MONTH FROM NOW())
      THEN DATE_TRUNC('year', NOW()) + MAKE_INTERVAL(months := financial_year_start - 1)
      ELSE DATE_TRUNC('year', NOW()) - INTERVAL '1 year' + MAKE_INTERVAL(months := financial_year_start - 1)
    END
  INTO v_fy_start
  FROM companies WHERE id = p_company_id;

  SELECT COALESCE(SUM(jl.credit), 0)
  INTO v_revenue
  FROM journal_lines jl
  JOIN journal_entries je ON je.id = jl.journal_entry_id
  JOIN accounts a ON a.id = jl.account_id
  WHERE je.company_id = p_company_id
    AND je.status = 'posted'
    AND je.entry_date >= v_fy_start
    AND a.account_type = 'revenue'
    AND je.industry = p_industry;

  SELECT COALESCE(SUM(jl.debit), 0)
  INTO v_expenses
  FROM journal_lines jl
  JOIN journal_entries je ON je.id = jl.journal_entry_id
  JOIN accounts a ON a.id = jl.account_id
  WHERE je.company_id = p_company_id
    AND je.status = 'posted'
    AND je.entry_date >= v_fy_start
    AND a.account_type = 'expense'
    AND je.industry = p_industry;

  RETURN jsonb_build_object(
    'revenue', v_revenue,
    'expenses', v_expenses,
    'net_profit', v_revenue - v_expenses
  );
END;
$$;

-- ============================================================
-- MONTHLY REVENUE & EXPENSES FUNCTION
-- ============================================================

CREATE OR REPLACE FUNCTION get_monthly_revenue_expenses(
  p_company_id UUID,
  p_months INT DEFAULT 6
)
RETURNS TABLE(month TEXT, revenue NUMERIC, expenses NUMERIC)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  WITH months AS (
    SELECT
      date_trunc('month', NOW() - (i || ' months')::INTERVAL) AS month_start
    FROM generate_series(p_months - 1, 0, -1) AS i
  ),
  rev AS (
    SELECT
      date_trunc('month', je.entry_date) AS m,
      COALESCE(SUM(jl.credit), 0) AS total_revenue
    FROM journal_lines jl
    JOIN journal_entries je ON je.id = jl.journal_entry_id
    JOIN accounts a ON a.id = jl.account_id
    WHERE je.company_id = p_company_id
      AND je.status = 'posted'
      AND a.account_type = 'revenue'
      AND je.entry_date >= date_trunc('month', NOW() - ((p_months - 1) || ' months')::INTERVAL)
    GROUP BY date_trunc('month', je.entry_date)
  ),
  exp AS (
    SELECT
      date_trunc('month', je.entry_date) AS m,
      COALESCE(SUM(jl.debit), 0) AS total_expenses
    FROM journal_lines jl
    JOIN journal_entries je ON je.id = jl.journal_entry_id
    JOIN accounts a ON a.id = jl.account_id
    WHERE je.company_id = p_company_id
      AND je.status = 'posted'
      AND a.account_type = 'expense'
      AND je.entry_date >= date_trunc('month', NOW() - ((p_months - 1) || ' months')::INTERVAL)
    GROUP BY date_trunc('month', je.entry_date)
  )
  SELECT
    TO_CHAR(months.month_start, 'Mon') AS month,
    COALESCE(rev.total_revenue, 0) AS revenue,
    COALESCE(exp.total_expenses, 0) AS expenses
  FROM months
  LEFT JOIN rev ON rev.m = months.month_start
  LEFT JOIN exp ON exp.m = months.month_start
  ORDER BY months.month_start;
END;
$$;

-- ============================================================
-- CURRENT STOCK FUNCTION
-- ============================================================

CREATE OR REPLACE FUNCTION get_item_stock(p_item_id UUID)
RETURNS NUMERIC
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT COALESCE(SUM(quantity), 0)
  FROM inventory_transactions
  WHERE item_id = p_item_id;
$$;

-- ============================================================
-- ACCOUNT BALANCE FUNCTION
-- ============================================================

CREATE OR REPLACE FUNCTION get_account_balance(
  p_account_id UUID,
  p_as_of_date DATE DEFAULT CURRENT_DATE
)
RETURNS NUMERIC
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
AS $$
DECLARE
  v_account_type account_type;
  v_total_debit NUMERIC;
  v_total_credit NUMERIC;
BEGIN
  SELECT a.account_type INTO v_account_type
  FROM accounts a WHERE a.id = p_account_id;

  SELECT
    COALESCE(SUM(jl.debit), 0),
    COALESCE(SUM(jl.credit), 0)
  INTO v_total_debit, v_total_credit
  FROM journal_lines jl
  JOIN journal_entries je ON je.id = jl.journal_entry_id
  WHERE jl.account_id = p_account_id
    AND je.status = 'posted'
    AND je.entry_date <= p_as_of_date;

  -- Normal balance: assets/expenses debit; liabilities/equity/revenue credit
  IF v_account_type IN ('asset', 'expense') THEN
    RETURN v_total_debit - v_total_credit;
  ELSE
    RETURN v_total_credit - v_total_debit;
  END IF;
END;
$$;
