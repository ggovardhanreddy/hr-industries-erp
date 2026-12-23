// HR Industries – Shared TypeScript Types

// ============================================================
// CORE ENUMS
// ============================================================

export type Industry = 'dairy' | 'poultry' | 'paper' | 'shared';
export type AccountType = 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';
export type BillStatus = 'draft' | 'pending' | 'approved' | 'paid' | 'partial' | 'overdue' | 'cancelled';
export type PaymentStatus = 'pending_approval' | 'approved' | 'rejected' | 'paid' | 'cancelled';
export type JournalStatus = 'draft' | 'posted' | 'reversed';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'rejected' | 'overdue';
export type PartnerRole = 'owner' | 'partner';
export type PartnerStatus = 'invited' | 'active' | 'suspended';

// ============================================================
// COMPANY & PARTNERS
// ============================================================

export interface Company {
  id: string;
  name: string;
  legal_name?: string;
  registration_no?: string;
  gst_number?: string;
  address?: string;
  city?: string;
  state?: string;
  country: string;
  phone?: string;
  email?: string;
  logo_url?: string;
  financial_year_start: number;
  currency: string;
  timezone: string;
  settings: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface Partner {
  id: string;
  company_id: string;
  user_id?: string;
  name: string;
  email: string;
  phone?: string;
  role: PartnerRole;
  capital_share: number;
  permissions: string[];
  status: PartnerStatus;
  invited_at?: string;
  joined_at?: string;
  avatar_url?: string;
  created_at: string;
  updated_at: string;
}

// ============================================================
// ACCOUNTING
// ============================================================

export interface Account {
  id: string;
  company_id: string;
  code: string;
  name: string;
  account_type: AccountType;
  parent_id?: string;
  industry: Industry;
  is_bank: boolean;
  is_cash: boolean;
  is_receivable: boolean;
  is_payable: boolean;
  currency: string;
  description?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface JournalEntry {
  id: string;
  company_id: string;
  entry_number: string;
  entry_date: string;
  description: string;
  industry: Industry;
  reference_type?: string;
  reference_id?: string;
  status: JournalStatus;
  reversed_by?: string;
  total_debit: number;
  total_credit: number;
  posted_at?: string;
  posted_by?: string;
  created_by?: string;
  created_at: string;
  updated_at: string;
  lines?: JournalLine[];
}

export interface JournalLine {
  id: string;
  company_id: string;
  journal_entry_id: string;
  account_id: string;
  description?: string;
  debit: number;
  credit: number;
  entity_type?: string;
  entity_id?: string;
  created_at: string;
  account?: Account;
}

// ============================================================
// SUPPLIERS & CUSTOMERS
// ============================================================

export interface Supplier {
  id: string;
  company_id: string;
  name: string;
  code?: string;
  phone?: string;
  email?: string;
  address?: string;
  gst_number?: string;
  industry: Industry;
  category?: string;
  account_id?: string;
  opening_balance: number;
  is_active: boolean;
  notes?: string;
  created_at: string;
  updated_at: string;
  deleted_at?: string;
}

export interface Customer {
  id: string;
  company_id: string;
  name: string;
  code?: string;
  phone?: string;
  email?: string;
  address?: string;
  gst_number?: string;
  industry: Industry;
  category?: string;
  account_id?: string;
  opening_balance: number;
  is_active: boolean;
  notes?: string;
  created_at: string;
  updated_at: string;
  deleted_at?: string;
}

// ============================================================
// BILLS & INVOICES
// ============================================================

export interface Bill {
  id: string;
  company_id: string;
  bill_number: string;
  supplier_id: string;
  industry: Industry;
  entity_type?: string;
  entity_id?: string;
  bill_date: string;
  due_date?: string;
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  paid_amount: number;
  outstanding: number;
  status: BillStatus;
  description?: string;
  attachment_url?: string;
  journal_entry_id?: string;
  created_by?: string;
  created_at: string;
  updated_at: string;
  supplier?: Supplier;
  lines?: InvoiceLine[];
}

export interface Invoice {
  id: string;
  company_id: string;
  invoice_number: string;
  customer_id: string;
  industry: Industry;
  entity_type?: string;
  entity_id?: string;
  invoice_date: string;
  due_date?: string;
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  paid_amount: number;
  outstanding: number;
  status: BillStatus;
  description?: string;
  attachment_url?: string;
  journal_entry_id?: string;
  created_by?: string;
  created_at: string;
  updated_at: string;
  customer?: Customer;
  lines?: InvoiceLine[];
}

export interface InvoiceLine {
  id: string;
  company_id: string;
  invoice_id?: string;
  bill_id?: string;
  description: string;
  quantity: number;
  unit?: string;
  unit_price: number;
  tax_rate: number;
  tax_amount: number;
  line_total: number;
  account_id?: string;
}

// ============================================================
// PAYMENTS & APPROVALS
// ============================================================

export interface Payment {
  id: string;
  company_id: string;
  payment_number: string;
  payment_type: 'outgoing' | 'incoming';
  industry: Industry;
  payee_type?: string;
  payee_id?: string;
  bank_account_id?: string;
  payment_method?: string;
  amount: number;
  payment_date?: string;
  reference?: string;
  description?: string;
  status: PaymentStatus;
  idempotency_key?: string;
  journal_entry_id?: string;
  initiated_by?: string;
  created_at: string;
  updated_at: string;
  approval_request?: ApprovalRequest;
}

export interface BankAccount {
  id: string;
  company_id: string;
  account_id: string;
  name: string;
  account_number?: string;
  bank_name?: string;
  branch?: string;
  ifsc_code?: string;
  account_type: string;
  opening_balance: number;
  current_balance: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ApprovalRequest {
  id: string;
  company_id: string;
  payment_id: string;
  status: 'pending' | 'fully_approved' | 'rejected';
  required_approvals: number;
  current_approvals: number;
  created_at: string;
  updated_at: string;
  votes?: ApprovalVote[];
}

export interface ApprovalVote {
  id: string;
  company_id: string;
  approval_request_id: string;
  partner_id: string;
  vote: 'approved' | 'rejected';
  comment?: string;
  voted_at: string;
  partner?: Partner;
}

// ============================================================
// DAIRY
// ============================================================

export interface Cow {
  id: string;
  company_id: string;
  cow_id: string;
  ear_tag?: string;
  name?: string;
  breed?: string;
  birth_date?: string;
  purchase_date?: string;
  purchase_price?: number;
  seller_id?: string;
  shed?: string;
  section?: string;
  lactation_no: number;
  status: 'active' | 'dry' | 'pregnant' | 'sold' | 'dead';
  photo_url?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
  deleted_at?: string;
}

export interface MilkRecord {
  id: string;
  company_id: string;
  cow_id: string;
  collection_date: string;
  morning_qty: number;
  evening_qty: number;
  total_qty: number;
  rejected_qty: number;
  fat_percent?: number;
  snf_percent?: number;
  recorded_by?: string;
  verified_by?: string;
  notes?: string;
  created_at: string;
}

// ============================================================
// POULTRY
// ============================================================

export interface PoultryBatch {
  id: string;
  company_id: string;
  batch_id: string;
  batch_name: string;
  breed?: string;
  bird_type?: string;
  supplier_id?: string;
  arrival_date: string;
  initial_quantity: number;
  purchase_rate?: number;
  house_location?: string;
  expected_cycle_days?: number;
  status: 'active' | 'closed' | 'sold';
  notes?: string;
  created_at: string;
  updated_at: string;
  deleted_at?: string;
}

export interface EggCollection {
  id: string;
  company_id: string;
  batch_id: string;
  collection_date: string;
  morning_count: number;
  evening_count: number;
  total_eggs: number;
  damaged_eggs: number;
  rejected_eggs: number;
  saleable_eggs: number;
  dispatched_eggs: number;
  customer_id?: string;
  recorded_by?: string;
  created_at: string;
}

// ============================================================
// PAPER INDUSTRY
// ============================================================

export interface PaperMachine {
  id: string;
  company_id: string;
  machine_id: string;
  machine_name: string;
  manufacturer?: string;
  model?: string;
  serial_number?: string;
  purchase_value?: number;
  installation_date?: string;
  location?: string;
  department?: string;
  operator_name?: string;
  status: 'active' | 'idle' | 'maintenance' | 'breakdown';
  notes?: string;
  created_at: string;
  updated_at: string;
  deleted_at?: string;
}

export interface PaperProduction {
  id: string;
  company_id: string;
  machine_id: string;
  production_date: string;
  shift?: string;
  target_output?: number;
  actual_output?: number;
  unit: string;
  wastage: number;
  quality_result?: string;
  production_cost?: number;
  notes?: string;
  recorded_by?: string;
  created_at: string;
}

// ============================================================
// INVENTORY
// ============================================================

export interface InventoryItem {
  id: string;
  company_id: string;
  item_code?: string;
  item_name: string;
  category: string;
  industry: Industry;
  unit: string;
  min_stock: number;
  reorder_level: number;
  storage_location?: string;
  supplier_id?: string;
  account_id?: string;
  description?: string;
  is_active: boolean;
  current_stock?: number;
  created_at: string;
  updated_at: string;
}

export interface InventoryTransaction {
  id: string;
  company_id: string;
  item_id: string;
  transaction_type: string;
  transaction_date: string;
  quantity: number;
  unit_cost?: number;
  total_cost?: number;
  entity_type?: string;
  entity_id?: string;
  reference_type?: string;
  reference_id?: string;
  notes?: string;
  created_by?: string;
  created_at: string;
}

// ============================================================
// TASKS
// ============================================================

export interface Task {
  id: string;
  company_id: string;
  title: string;
  description?: string;
  industry: Industry;
  entity_type?: string;
  entity_id?: string;
  task_type: string;
  priority: TaskPriority;
  status: TaskStatus;
  assigned_to?: string;
  start_time?: string;
  due_time?: string;
  completed_at?: string;
  verified_by?: string;
  photo_url?: string;
  notes?: string;
  recurrence_rule?: string;
  parent_task_id?: string;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

// ============================================================
// NOTIFICATIONS
// ============================================================

export interface Notification {
  id: string;
  company_id: string;
  partner_id?: string;
  title: string;
  body: string;
  type: string;
  reference_type?: string;
  reference_id?: string;
  industry?: Industry;
  is_read: boolean;
  read_at?: string;
  delivered_push: boolean;
  delivered_email: boolean;
  created_at: string;
}

// ============================================================
// AUDIT
// ============================================================

export interface AuditLog {
  id: string;
  company_id: string;
  user_id?: string;
  partner_name?: string;
  table_name: string;
  record_id: string;
  action: string;
  old_data?: Record<string, unknown>;
  new_data?: Record<string, unknown>;
  diff?: Record<string, unknown>;
  ip_address?: string;
  created_at: string;
}

// ============================================================
// API RESPONSE TYPES
// ============================================================

export interface ApiResponse<T> {
  data: T | null;
  error: string | null;
  success: boolean;
}

export interface PaginatedResponse<T> {
  data: T[];
  count: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface DashboardSummary {
  totalRevenue: number;
  totalExpenses: number;
  netProfit: number;
  cashBalance: number;
  bankBalances: { accountName: string; balance: number }[];
  receivables: number;
  payables: number;
  pendingApprovals: number;
  billsDue: number;
}

export interface IndustrySummary {
  industry: Industry;
  revenue: number;
  expenses: number;
  netProfit: number;
  pendingItems: number;
}
