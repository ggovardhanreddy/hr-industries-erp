-- ============================================================
-- HR Industries ERP
-- Migration 003: Indexes and Row Level Security
-- ============================================================

-- ============================================================
-- INDEXES
-- ============================================================

-- Companies & Partners
CREATE INDEX idx_partners_company_id ON partners(company_id);
CREATE INDEX idx_partners_user_id ON partners(user_id);

-- Accounts
CREATE INDEX idx_accounts_company_id ON accounts(company_id);
CREATE INDEX idx_accounts_account_type ON accounts(company_id, account_type);

-- Journal entries
CREATE INDEX idx_je_company_date ON journal_entries(company_id, entry_date DESC);
CREATE INDEX idx_je_status ON journal_entries(company_id, status);
CREATE INDEX idx_je_industry ON journal_entries(company_id, industry);
CREATE INDEX idx_je_reference ON journal_entries(company_id, reference_type, reference_id);
CREATE INDEX idx_jl_journal_id ON journal_lines(journal_entry_id);
CREATE INDEX idx_jl_account_id ON journal_lines(account_id);
CREATE INDEX idx_jl_entity ON journal_lines(entity_type, entity_id);

-- Bills & Invoices
CREATE INDEX idx_bills_company ON bills(company_id, bill_date DESC);
CREATE INDEX idx_bills_supplier ON bills(company_id, supplier_id);
CREATE INDEX idx_bills_status ON bills(company_id, status);
CREATE INDEX idx_bills_due_date ON bills(company_id, due_date);
CREATE INDEX idx_bills_entity ON bills(company_id, entity_type, entity_id);

CREATE INDEX idx_invoices_company ON invoices(company_id, invoice_date DESC);
CREATE INDEX idx_invoices_customer ON invoices(company_id, customer_id);
CREATE INDEX idx_invoices_status ON invoices(company_id, status);

-- Payments
CREATE INDEX idx_payments_company ON payments(company_id, created_at DESC);
CREATE INDEX idx_payments_status ON payments(company_id, status);
CREATE INDEX idx_payments_industry ON payments(company_id, industry);

-- Approvals
CREATE INDEX idx_approval_requests_payment ON approval_requests(payment_id);
CREATE INDEX idx_approval_votes_request ON approval_votes(approval_request_id);

-- Dairy
CREATE INDEX idx_cows_company ON cows(company_id);
CREATE INDEX idx_cows_status ON cows(company_id, status);
CREATE INDEX idx_milk_records_cow_date ON milk_records(cow_id, collection_date DESC);
CREATE INDEX idx_milk_records_company_date ON milk_records(company_id, collection_date DESC);
CREATE INDEX idx_cow_health_cow ON cow_health_records(cow_id);
CREATE INDEX idx_cow_breeding_cow ON cow_breeding_records(cow_id);

-- Poultry
CREATE INDEX idx_batches_company ON poultry_batches(company_id);
CREATE INDEX idx_bird_counts_batch_date ON poultry_bird_counts(batch_id, record_date DESC);
CREATE INDEX idx_egg_collections_batch_date ON egg_collections(batch_id, collection_date DESC);

-- Paper
CREATE INDEX idx_machines_company ON paper_machines(company_id);
CREATE INDEX idx_production_machine_date ON paper_production(machine_id, production_date DESC);
CREATE INDEX idx_maintenance_machine ON machine_maintenance(machine_id);
CREATE INDEX idx_maintenance_status ON machine_maintenance(company_id, status);

-- Inventory
CREATE INDEX idx_inv_items_company ON inventory_items(company_id, industry);
CREATE INDEX idx_inv_transactions_item ON inventory_transactions(item_id, transaction_date DESC);
CREATE INDEX idx_inv_transactions_entity ON inventory_transactions(entity_type, entity_id);

-- Tasks
CREATE INDEX idx_tasks_company ON tasks(company_id);
CREATE INDEX idx_tasks_entity ON tasks(entity_type, entity_id);
CREATE INDEX idx_tasks_status ON tasks(company_id, status);
CREATE INDEX idx_tasks_due ON tasks(company_id, due_time);
CREATE INDEX idx_tasks_industry ON tasks(company_id, industry);

-- Notifications
CREATE INDEX idx_notifications_partner ON notifications(partner_id, is_read, created_at DESC);
CREATE INDEX idx_notifications_company ON notifications(company_id, created_at DESC);

-- Documents
CREATE INDEX idx_documents_company ON documents(company_id, created_at DESC);
CREATE INDEX idx_documents_entity ON documents(entity_type, entity_id);

-- Audit
CREATE INDEX idx_audit_company ON audit_logs(company_id, created_at DESC);
CREATE INDEX idx_audit_record ON audit_logs(table_name, record_id);

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

-- Enable RLS on all tables
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE journal_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE journal_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE bank_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE approval_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE approval_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE cows ENABLE ROW LEVEL SECURITY;
ALTER TABLE milk_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE cow_health_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE cow_breeding_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE poultry_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE poultry_bird_counts ENABLE ROW LEVEL SECURITY;
ALTER TABLE egg_collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE poultry_health_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE paper_machines ENABLE ROW LEVEL SECURITY;
ALTER TABLE paper_production ENABLE ROW LEVEL SECURITY;
ALTER TABLE machine_maintenance ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE entity_links ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- HELPER FUNCTION: Get user's company_id from JWT / partners table
-- ============================================================

CREATE OR REPLACE FUNCTION get_user_company_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT company_id
  FROM partners
  WHERE user_id = auth.uid()
    AND status = 'active'
  LIMIT 1;
$$;

-- ============================================================
-- BASE RLS POLICIES: Company isolation
-- Active partners can read all company data
-- ============================================================

-- Companies: partners can see their company
CREATE POLICY "partners_view_own_company" ON companies
  FOR SELECT
  USING (id = get_user_company_id());

-- Partners: can see all partners in their company
CREATE POLICY "partners_view_company_partners" ON partners
  FOR SELECT
  USING (company_id = get_user_company_id());

-- Partners: only owner can manage partners
CREATE POLICY "owner_manage_partners" ON partners
  FOR ALL
  USING (
    company_id = get_user_company_id()
    AND EXISTS (
      SELECT 1 FROM partners p
      WHERE p.user_id = auth.uid()
        AND p.company_id = get_user_company_id()
        AND p.role = 'owner'
    )
  );

-- Audit logs: read only
CREATE POLICY "partners_view_audit_logs" ON audit_logs
  FOR SELECT
  USING (company_id = get_user_company_id());

-- NO INSERT/UPDATE/DELETE directly (only triggers)
CREATE POLICY "audit_logs_no_direct_write" ON audit_logs
  FOR INSERT WITH CHECK (FALSE);

CREATE POLICY "audit_logs_no_update" ON audit_logs
  FOR UPDATE WITH CHECK (FALSE);

CREATE POLICY "audit_logs_no_delete" ON audit_logs
  FOR DELETE USING (FALSE);

-- Accounts
CREATE POLICY "partners_access_accounts" ON accounts
  FOR ALL
  USING (company_id = get_user_company_id());

-- Journal entries: read + create draft, NO direct posting
CREATE POLICY "partners_view_journals" ON journal_entries
  FOR SELECT
  USING (company_id = get_user_company_id());

CREATE POLICY "partners_create_draft_journals" ON journal_entries
  FOR INSERT
  WITH CHECK (
    company_id = get_user_company_id()
    AND status = 'draft'
  );

-- NO direct updates to posted entries
CREATE POLICY "partners_cannot_post_journals" ON journal_entries
  FOR UPDATE
  USING (
    company_id = get_user_company_id()
    AND status = 'draft'
  );

-- Journal lines
CREATE POLICY "partners_access_journal_lines" ON journal_lines
  FOR ALL
  USING (company_id = get_user_company_id());

-- Suppliers, Customers, Bills, Invoices, etc.
-- Apply company isolation for all remaining tables

DO $$
DECLARE
  t TEXT;
  tables TEXT[] := ARRAY[
    'suppliers', 'customers', 'bills', 'invoices', 'invoice_lines',
    'bank_accounts', 'payments', 'payment_allocations',
    'approval_requests', 'approval_votes',
    'cows', 'milk_records', 'cow_health_records', 'cow_breeding_records',
    'poultry_batches', 'poultry_bird_counts', 'egg_collections', 'poultry_health_records',
    'paper_machines', 'paper_production', 'machine_maintenance',
    'inventory_items', 'inventory_transactions',
    'tasks', 'notifications', 'documents', 'entity_links'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format(
      'CREATE POLICY "company_isolation_%s" ON %I
       FOR ALL
       USING (company_id = get_user_company_id())',
      t, t
    );
  END LOOP;
END $$;

-- Approval votes: only own partner can vote
CREATE POLICY "own_vote_insert" ON approval_votes
  FOR INSERT
  WITH CHECK (
    company_id = get_user_company_id()
    AND partner_id = (
      SELECT id FROM partners WHERE user_id = auth.uid() LIMIT 1
    )
  );

-- Notifications: each partner sees their own + broadcasts (partner_id IS NULL)
DROP POLICY IF EXISTS "company_isolation_notifications" ON notifications;
CREATE POLICY "partner_own_notifications" ON notifications
  FOR SELECT
  USING (
    company_id = get_user_company_id()
    AND (
      partner_id IS NULL
      OR partner_id = (SELECT id FROM partners WHERE user_id = auth.uid() LIMIT 1)
    )
  );
