// Client-side Excel generation using SheetJS (xlsx)
// All generation happens in the browser — no server needed.

import * as XLSX from 'xlsx';
import { api } from '@/lib/api/client';

// ─── Branding ────────────────────────────────────────────────────────────────
const COMPANY_NAME = 'HR Industries Group of Companies';
const COMPANY_SUBTITLE = 'HR Farms | Poultry Farm | Paper Industry';

// ─── Types ───────────────────────────────────────────────────────────────────
export interface SheetConfig {
  name: string;
  title: string;
  subtitle?: string;
  headers: string[];
  rows: (string | number | null)[][];
  totalsRow?: (string | number | null)[];
  columnWidths?: number[];
}

export interface ExcelConfig {
  filename: string;
  sheets: SheetConfig[];
}

// ─── Helper: safe number ──────────────────────────────────────────────────────
function num(val: unknown): number {
  const n = Number(val);
  return isNaN(n) ? 0 : n;
}

// ─── Helper: safe date string ────────────────────────────────────────────────
function dateStr(val: unknown): string {
  if (!val) return '';
  try {
    const d = new Date(val as string);
    if (isNaN(d.getTime())) return String(val);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return String(val);
  }
}

// ─── Helper: today as YYYY-MM-DD ─────────────────────────────────────────────
function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

// ─── Helper: generate filename ───────────────────────────────────────────────
function makeFilename(name: string): string {
  return `HR-Industries-${name}-${todayStr()}`;
}

// ─── Helper: extract array from API response ─────────────────────────────────
function extractArray(data: unknown): any[] {
  if (Array.isArray(data)) return data;
  const d = data as any;
  if (Array.isArray(d?.data)) return d.data;
  return [];
}

// ─── Core: downloadExcel ─────────────────────────────────────────────────────
export function downloadExcel(config: ExcelConfig): void {
  const wb = XLSX.utils.book_new();

  for (const sheet of config.sheets) {
    const colCount = sheet.headers.length;
    const aoa: (string | number | null)[][] = [];

    // Row 1 – Company name (merged)
    aoa.push([COMPANY_NAME, ...Array(colCount - 1).fill(null)]);
    // Row 2 – Sheet title
    aoa.push([sheet.title, ...Array(colCount - 1).fill(null)]);
    // Row 3 – Generated timestamp
    aoa.push([
      `Generated: ${new Date().toLocaleString('en-IN')}${sheet.subtitle ? '  |  ' + sheet.subtitle : ''}`,
      ...Array(colCount - 1).fill(null),
    ]);
    // Row 4 – blank spacer
    aoa.push(Array(colCount).fill(null));
    // Row 5 – Headers
    aoa.push([...sheet.headers]);
    // Data rows
    for (const row of sheet.rows) {
      aoa.push(row.map(cell => cell ?? null));
    }
    // Totals row (if provided)
    if (sheet.totalsRow) {
      aoa.push(sheet.totalsRow.map(cell => cell ?? null));
    }

    const ws = XLSX.utils.aoa_to_sheet(aoa);

    // ── Merges for header rows ────────────────────────────────────────────────
    ws['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: colCount - 1 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: colCount - 1 } },
      { s: { r: 2, c: 0 }, e: { r: 2, c: colCount - 1 } },
    ];

    // ── Column widths ─────────────────────────────────────────────────────────
    if (sheet.columnWidths?.length) {
      ws['!cols'] = sheet.columnWidths.map(w => ({ wch: w }));
    } else {
      // Auto-width: measure headers + a few data rows
      const widths = sheet.headers.map((h, i) => {
        let max = String(h).length;
        for (const row of sheet.rows.slice(0, 50)) {
          const cellLen = String(row[i] ?? '').length;
          if (cellLen > max) max = cellLen;
        }
        return { wch: Math.min(Math.max(max + 2, 10), 40) };
      });
      ws['!cols'] = widths;
    }

    XLSX.utils.book_append_sheet(wb, ws, sheet.name.slice(0, 31));
  }

  XLSX.writeFile(wb, config.filename + '.xlsx');
}

// ═══════════════════════════════════════════════════════════════════════════════
// Individual report generators
// ═══════════════════════════════════════════════════════════════════════════════

// 1. Cow Register ──────────────────────────────────────────────────────────────
export async function downloadCowRegister(): Promise<void> {
  const data = await api.get<any>('/api/v1/dairy/cows');
  const items = extractArray(data);

  const rows = items.map((c: any) => [
    c.cow_id ?? c.id ?? '',
    c.ear_tag ?? '',
    c.name ?? '',
    c.breed ?? '',
    c.shed ?? '',
    c.section ?? '',
    c.status ?? '',
    num(c.lactation_no ?? c.lactation_number),
    dateStr(c.birth_date ?? c.dob),
    dateStr(c.purchase_date),
    num(c.purchase_price),
  ]);

  downloadExcel({
    filename: makeFilename('Cow-Register'),
    sheets: [
      {
        name: 'Cow Register',
        title: 'Cow Register — HR Farms (Dairy)',
        subtitle: `Total cows: ${items.length}`,
        headers: [
          'Cow ID', 'Ear Tag', 'Name', 'Breed', 'Shed', 'Section',
          'Status', 'Lactation No', 'Birth Date', 'Purchase Date', 'Purchase Price (₹)',
        ],
        rows,
        columnWidths: [10, 12, 15, 15, 10, 12, 12, 14, 14, 15, 18],
      },
    ],
  });
}

// 2. Milk Collection ───────────────────────────────────────────────────────────
export async function downloadMilkCollection(): Promise<void> {
  const data = await api.get<any>('/api/v1/dairy/milk/summary');
  const items = extractArray(data);

  const rows = items.map((m: any) => [
    dateStr(m.collection_date),
    num(m.cows_milked),
    num(m.morning_total ?? m.morning_milk),
    num(m.evening_total ?? m.evening_milk),
    num(m.total_milk),
    num(m.rejected_milk ?? m.rejected ?? 0),
    num(m.avg_fat),
    num(m.avg_snf),
  ]);

  // Totals
  const totalMilked    = rows.reduce((s: number, r: any[]) => s + (r[1] as number), 0);
  const totalMorning   = rows.reduce((s: number, r: any[]) => s + (r[2] as number), 0);
  const totalEvening   = rows.reduce((s: number, r: any[]) => s + (r[3] as number), 0);
  const totalMilk      = rows.reduce((s: number, r: any[]) => s + (r[4] as number), 0);
  const totalRejected  = rows.reduce((s: number, r: any[]) => s + (r[5] as number), 0);

  downloadExcel({
    filename: makeFilename('Milk-Collection-30Days'),
    sheets: [
      {
        name: 'Milk Collection',
        title: 'Milk Collection Report — Last 30 Days',
        subtitle: `${items.length} records`,
        headers: [
          'Date', 'Cows Milked', 'Morning Total (L)', 'Evening Total (L)',
          'Total Milk (L)', 'Rejected (L)', 'Avg Fat %', 'Avg SNF %',
        ],
        rows,
        totalsRow: ['TOTAL', totalMilked, totalMorning, totalEvening, totalMilk, totalRejected, '', ''],
        columnWidths: [15, 14, 18, 18, 16, 14, 12, 12],
      },
    ],
  });
}

// 3. Poultry Batches ───────────────────────────────────────────────────────────
export async function downloadPoultryBatches(): Promise<void> {
  const data = await api.get<any>('/api/v1/poultry/batches');
  const items = extractArray(data);

  const rows = items.map((b: any) => [
    b.batch_id ?? b.id ?? '',
    b.batch_name ?? b.name ?? '',
    b.bird_type ?? '',
    b.breed ?? '',
    dateStr(b.arrival_date),
    num(b.initial_birds ?? b.bird_count),
    num(b.purchase_rate ?? b.cost_per_bird),
    b.house_location ?? b.location ?? '',
    b.status ?? '',
  ]);

  downloadExcel({
    filename: makeFilename('Poultry-Batch-Register'),
    sheets: [
      {
        name: 'Poultry Batches',
        title: 'Poultry Batch Register',
        subtitle: `Total batches: ${items.length}`,
        headers: [
          'Batch ID', 'Batch Name', 'Bird Type', 'Breed', 'Arrival Date',
          'Initial Birds', 'Purchase Rate (₹)', 'House Location', 'Status',
        ],
        rows,
        columnWidths: [12, 18, 14, 14, 14, 14, 18, 18, 12],
      },
    ],
  });
}

// 4. Machine Register ──────────────────────────────────────────────────────────
export async function downloadMachineRegister(): Promise<void> {
  const data = await api.get<any>('/api/v1/paper/machines');
  const items = extractArray(data);

  const rows = items.map((m: any) => [
    m.machine_id ?? m.id ?? '',
    m.machine_name ?? m.name ?? '',
    m.manufacturer ?? '',
    m.model ?? '',
    m.location ?? '',
    m.department ?? '',
    m.operator ?? m.assigned_operator ?? '',
    m.status ?? '',
  ]);

  downloadExcel({
    filename: makeFilename('Machine-Register'),
    sheets: [
      {
        name: 'Machine Register',
        title: 'Machine Register — Paper Industry',
        subtitle: `Total machines: ${items.length}`,
        headers: [
          'Machine ID', 'Machine Name', 'Manufacturer', 'Model',
          'Location', 'Department', 'Operator', 'Status',
        ],
        rows,
        columnWidths: [12, 20, 18, 16, 16, 16, 18, 12],
      },
    ],
  });
}

// 5. Bills Register ────────────────────────────────────────────────────────────
export async function downloadBillsRegister(): Promise<void> {
  const data = await api.get<any>('/api/v1/finance/bills');
  const items = extractArray(data);

  const rows = items.map((b: any) => [
    b.bill_no ?? b.bill_number ?? b.id ?? '',
    b.supplier_name ?? b.supplier ?? '',
    b.industry ?? '',
    dateStr(b.bill_date ?? b.date),
    dateStr(b.due_date),
    num(b.subtotal),
    num(b.tax_amount ?? b.tax),
    num(b.total_amount ?? b.total),
    num(b.paid_amount ?? b.amount_paid),
    num(b.outstanding_amount ?? (num(b.total_amount ?? b.total) - num(b.paid_amount ?? b.amount_paid))),
    b.status ?? '',
  ]);

  const totalAmount      = rows.reduce((s: number, r: any[]) => s + (r[7] as number), 0);
  const totalPaid        = rows.reduce((s: number, r: any[]) => s + (r[8] as number), 0);
  const totalOutstanding = rows.reduce((s: number, r: any[]) => s + (r[9] as number), 0);

  downloadExcel({
    filename: makeFilename('Bills-Register'),
    sheets: [
      {
        name: 'Bills Register',
        title: 'Bills & Expenses Register',
        subtitle: `${items.length} bills`,
        headers: [
          'Bill No', 'Supplier', 'Industry', 'Bill Date', 'Due Date',
          'Subtotal (₹)', 'Tax (₹)', 'Total (₹)', 'Paid (₹)', 'Outstanding (₹)', 'Status',
        ],
        rows,
        totalsRow: ['TOTAL', '', '', '', '', '', '', totalAmount, totalPaid, totalOutstanding, ''],
        columnWidths: [12, 20, 12, 13, 13, 14, 12, 14, 14, 16, 12],
      },
    ],
  });
}

// 6. Invoices Register ────────────────────────────────────────────────────────
export async function downloadInvoicesRegister(): Promise<void> {
  const data = await api.get<any>('/api/v1/finance/invoices');
  const items = extractArray(data);

  const rows = items.map((inv: any) => [
    inv.invoice_no ?? inv.invoice_number ?? inv.id ?? '',
    inv.customer_name ?? inv.customer ?? '',
    inv.industry ?? '',
    dateStr(inv.invoice_date ?? inv.date),
    dateStr(inv.due_date),
    num(inv.total_amount ?? inv.total),
    num(inv.paid_amount ?? inv.amount_paid),
    num(inv.outstanding_amount ?? (num(inv.total_amount ?? inv.total) - num(inv.paid_amount ?? inv.amount_paid))),
    inv.status ?? '',
  ]);

  const totalAmount      = rows.reduce((s: number, r: any[]) => s + (r[5] as number), 0);
  const totalPaid        = rows.reduce((s: number, r: any[]) => s + (r[6] as number), 0);
  const totalOutstanding = rows.reduce((s: number, r: any[]) => s + (r[7] as number), 0);

  downloadExcel({
    filename: makeFilename('Invoices-Register'),
    sheets: [
      {
        name: 'Invoices Register',
        title: 'Sales & Invoices Register',
        subtitle: `${items.length} invoices`,
        headers: [
          'Invoice No', 'Customer', 'Industry', 'Date', 'Due Date',
          'Total (₹)', 'Paid (₹)', 'Outstanding (₹)', 'Status',
        ],
        rows,
        totalsRow: ['TOTAL', '', '', '', '', totalAmount, totalPaid, totalOutstanding, ''],
        columnWidths: [14, 22, 12, 13, 13, 14, 14, 16, 12],
      },
    ],
  });
}

// 7. Payments Register ────────────────────────────────────────────────────────
export async function downloadPaymentsRegister(): Promise<void> {
  const data = await api.get<any>('/api/v1/finance/payments');
  const items = extractArray(data);

  const rows = items.map((p: any) => [
    p.payment_no ?? p.payment_number ?? p.id ?? '',
    p.payment_type ?? p.type ?? '',
    num(p.amount),
    dateStr(p.payment_date ?? p.date),
    p.payment_method ?? p.method ?? '',
    p.status ?? '',
    p.description ?? p.remarks ?? '',
  ]);

  const totalAmount = rows.reduce((s: number, r: any[]) => s + (r[2] as number), 0);

  downloadExcel({
    filename: makeFilename('Payments-Register'),
    sheets: [
      {
        name: 'Payments',
        title: 'Payments Register',
        subtitle: `${items.length} payments`,
        headers: ['Payment No', 'Type', 'Amount (₹)', 'Date', 'Method', 'Status', 'Description'],
        rows,
        totalsRow: ['TOTAL', '', totalAmount, '', '', '', ''],
        columnWidths: [14, 14, 14, 13, 14, 12, 30],
      },
    ],
  });
}

// 8. Transaction / Journal Register ───────────────────────────────────────────
export async function downloadTransactionRegister(): Promise<void> {
  const data = await api.get<any>('/api/v1/finance/transactions');
  const items = extractArray(data);

  const rows = items.map((t: any) => [
    t.entry_no ?? t.transaction_no ?? t.id ?? '',
    dateStr(t.transaction_date ?? t.date),
    t.description ?? t.narration ?? '',
    t.industry ?? '',
    num(t.total_debit ?? t.debit_amount),
    num(t.total_credit ?? t.credit_amount),
    t.status ?? '',
  ]);

  const totalDebit  = rows.reduce((s: number, r: any[]) => s + (r[4] as number), 0);
  const totalCredit = rows.reduce((s: number, r: any[]) => s + (r[5] as number), 0);

  downloadExcel({
    filename: makeFilename('Journal-Entries'),
    sheets: [
      {
        name: 'Journal Entries',
        title: 'Journal Entries / Transaction Register',
        subtitle: `${items.length} entries`,
        headers: ['Entry No', 'Date', 'Description', 'Industry', 'Total Debit (₹)', 'Total Credit (₹)', 'Status'],
        rows,
        totalsRow: ['TOTAL', '', '', '', totalDebit, totalCredit, ''],
        columnWidths: [12, 13, 35, 12, 16, 16, 12],
      },
    ],
  });
}

// 9. Inventory Stock ───────────────────────────────────────────────────────────
export async function downloadInventoryStock(): Promise<void> {
  const data = await api.get<any>('/api/v1/inventory/items');
  const items = extractArray(data);

  const rows = items.map((item: any) => {
    const unitCost   = num(item.unit_cost ?? item.cost_per_unit ?? item.price);
    const stockQty   = num(item.current_stock ?? item.quantity ?? item.stock_quantity);
    const stockValue = unitCost * stockQty;
    return [
      item.item_code ?? item.sku ?? item.id ?? '',
      item.item_name ?? item.name ?? '',
      item.category ?? '',
      item.unit ?? item.unit_of_measure ?? '',
      stockQty,
      num(item.min_stock_level ?? item.reorder_level ?? item.min_stock),
      unitCost,
      stockValue,
    ];
  });

  const totalValue = rows.reduce((s: number, r: any[]) => s + (r[7] as number), 0);

  downloadExcel({
    filename: makeFilename('Inventory-Stock'),
    sheets: [
      {
        name: 'Inventory Stock',
        title: 'Inventory Stock Register',
        subtitle: `${items.length} items`,
        headers: [
          'Item Code', 'Item Name', 'Category', 'Unit',
          'Current Stock', 'Min Stock Level', 'Unit Cost (₹)', 'Stock Value (₹)',
        ],
        rows,
        totalsRow: ['TOTAL', '', '', '', '', '', '', totalValue],
        columnWidths: [12, 25, 16, 10, 14, 16, 14, 16],
      },
    ],
  });
}

// 10. Employee Register ────────────────────────────────────────────────────────
export async function downloadEmployeeRegister(): Promise<void> {
  const data = await api.get<any>('/api/v1/employees');
  const items = extractArray(data);

  const rows = items.map((e: any) => [
    e.emp_code ?? e.employee_code ?? e.id ?? '',
    `${e.first_name ?? ''} ${e.last_name ?? ''}`.trim() || (e.full_name ?? e.name ?? ''),
    e.department ?? '',
    e.designation ?? e.position ?? '',
    e.industry ?? '',
    e.employment_type ?? e.emp_type ?? '',
    num(e.base_salary ?? e.salary),
    e.status ?? '',
    dateStr(e.joining_date ?? e.hire_date ?? e.start_date),
  ]);

  downloadExcel({
    filename: makeFilename('Employee-Register'),
    sheets: [
      {
        name: 'Employee Register',
        title: 'Employee Register — HR Industries Group',
        subtitle: `Total employees: ${items.length}`,
        headers: [
          'Emp Code', 'Full Name', 'Department', 'Designation', 'Industry',
          'Employment Type', 'Base Salary (₹)', 'Status', 'Joining Date',
        ],
        rows,
        columnWidths: [12, 22, 18, 20, 14, 18, 16, 12, 14],
      },
    ],
  });
}

// 11. Financial Summary (multi-sheet) ─────────────────────────────────────────
export async function downloadFinancialSummary(): Promise<void> {
  const [summaryData, dairyData, poultryData, paperData] = await Promise.all([
    api.get<any>('/api/v1/dashboard/summary'),
    api.get<any>('/api/v1/dashboard/industry/dairy'),
    api.get<any>('/api/v1/dashboard/industry/poultry'),
    api.get<any>('/api/v1/dashboard/industry/paper'),
  ]);

  const summary = (summaryData as any)?.data ?? summaryData ?? {};
  const dairy   = (dairyData as any)?.data   ?? dairyData   ?? {};
  const poultry = (poultryData as any)?.data  ?? poultryData ?? {};
  const paper   = (paperData as any)?.data    ?? paperData   ?? {};

  const totalRevenue  = num(summary.total_revenue);
  const totalExpenses = num(summary.total_expenses);
  const netProfit     = totalRevenue - totalExpenses;
  const cashBalance   = num(summary.cash_balance);

  // Sheet 1: Company Summary
  const summaryRows: (string | number | null)[][] = [
    ['Total Revenue',  totalRevenue],
    ['Total Expenses', totalExpenses],
    ['Net Profit',     netProfit],
    ['Cash Balance',   cashBalance],
  ];

  // Sheet 2: Industry Performance
  const industryRows: (string | number | null)[][] = [
    ['Dairy',   num(dairy.revenue),   num(dairy.expenses),   num(dairy.profit)   || num(dairy.revenue) - num(dairy.expenses)],
    ['Poultry', num(poultry.revenue), num(poultry.expenses), num(poultry.profit) || num(poultry.revenue) - num(poultry.expenses)],
    ['Paper',   num(paper.revenue),   num(paper.expenses),   num(paper.profit)   || num(paper.revenue) - num(paper.expenses)],
  ];

  const indTotalRev  = industryRows.reduce((s, r) => s + (r[1] as number), 0);
  const indTotalExp  = industryRows.reduce((s, r) => s + (r[2] as number), 0);
  const indTotalProf = industryRows.reduce((s, r) => s + (r[3] as number), 0);

  downloadExcel({
    filename: makeFilename('Financial-Summary'),
    sheets: [
      {
        name: 'Company Summary',
        title: 'Company Financial Summary',
        subtitle: `As of ${new Date().toLocaleDateString('en-IN')}`,
        headers: ['Metric', 'Amount (₹)'],
        rows: summaryRows,
        columnWidths: [25, 20],
      },
      {
        name: 'Industry Performance',
        title: 'Industry-wise Performance',
        subtitle: `As of ${new Date().toLocaleDateString('en-IN')}`,
        headers: ['Industry', 'Revenue (₹)', 'Expenses (₹)', 'Profit (₹)'],
        rows: industryRows,
        totalsRow: ['TOTAL', indTotalRev, indTotalExp, indTotalProf],
        columnWidths: [18, 18, 18, 18],
      },
    ],
  });
}
