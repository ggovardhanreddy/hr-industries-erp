import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, formatDistanceToNow, parseISO } from 'date-fns';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// ============================================================
// NUMBER FORMATTING
// ============================================================

export function formatCurrency(amount: number, currency = 'INR'): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatNumber(value: number, decimals = 2): string {
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatCompactCurrency(amount: number): string {
  if (Math.abs(amount) >= 10_000_000) {
    return `₹${(amount / 10_000_000).toFixed(2)} Cr`;
  }
  if (Math.abs(amount) >= 100_000) {
    return `₹${(amount / 100_000).toFixed(2)} L`;
  }
  if (Math.abs(amount) >= 1_000) {
    return `₹${(amount / 1_000).toFixed(1)} K`;
  }
  return formatCurrency(amount);
}

// ============================================================
// DATE FORMATTING
// ============================================================

export function formatDate(date: string | Date): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return format(d, 'dd MMM yyyy');
}

export function formatDateTime(date: string | Date): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return format(d, 'dd MMM yyyy, hh:mm a');
}

export function formatRelativeTime(date: string | Date): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return formatDistanceToNow(d, { addSuffix: true });
}

// ============================================================
// INDUSTRY HELPERS
// ============================================================

export const industryConfig = {
  dairy: {
    label: 'Dairy – HR Farms',
    color: 'amber',
    bgClass: 'bg-amber-50 dark:bg-amber-900/20',
    textClass: 'text-amber-700 dark:text-amber-400',
    badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
    borderClass: 'border-amber-200 dark:border-amber-800',
  },
  poultry: {
    label: 'Poultry Farm',
    color: 'purple',
    bgClass: 'bg-purple-50 dark:bg-purple-900/20',
    textClass: 'text-purple-700 dark:text-purple-400',
    badgeClass: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
    borderClass: 'border-purple-200 dark:border-purple-800',
  },
  paper: {
    label: 'Paper Industry',
    color: 'emerald',
    bgClass: 'bg-emerald-50 dark:bg-emerald-900/20',
    textClass: 'text-emerald-700 dark:text-emerald-400',
    badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300',
    borderClass: 'border-emerald-200 dark:border-emerald-800',
  },
  shared: {
    label: 'Company',
    color: 'blue',
    bgClass: 'bg-blue-50 dark:bg-blue-900/20',
    textClass: 'text-blue-700 dark:text-blue-400',
    badgeClass: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
    borderClass: 'border-blue-200 dark:border-blue-800',
  },
};

// ============================================================
// ENTITY URL RESOLVER
// ============================================================

export function getEntityUrl(entityType: string, entityId: string): string {
  const routes: Record<string, string> = {
    cow: `/dairy/cows/${entityId}`,
    poultry_batch: `/poultry/batches/${entityId}`,
    paper_machine: `/paper/machines/${entityId}`,
    supplier: `/partners/suppliers/${entityId}`,
    customer: `/partners/customers/${entityId}`,
    bill: `/bills/${entityId}`,
    invoice: `/invoices/${entityId}`,
    payment: `/payments/${entityId}`,
    inventory_item: `/inventory/${entityId}`,
    task: `/tasks/${entityId}`,
    partner: `/partners/${entityId}`,
  };
  return routes[entityType] ?? `/records/${entityType}/${entityId}`;
}

// ============================================================
// STATUS HELPERS
// ============================================================

export function getBillStatusConfig(status: string) {
  const configs: Record<string, { label: string; className: string }> = {
    draft: { label: 'Draft', className: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300' },
    pending: { label: 'Pending', className: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300' },
    approved: { label: 'Approved', className: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300' },
    paid: { label: 'Paid', className: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300' },
    partial: { label: 'Partial', className: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300' },
    overdue: { label: 'Overdue', className: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300' },
    cancelled: { label: 'Cancelled', className: 'bg-gray-100 text-gray-500 line-through' },
  };
  return configs[status] ?? configs.draft;
}

export function getPaymentStatusConfig(status: string) {
  const configs: Record<string, { label: string; className: string }> = {
    pending_approval: { label: 'Pending Approval', className: 'bg-yellow-100 text-yellow-800' },
    approved: { label: 'Approved', className: 'bg-blue-100 text-blue-800' },
    rejected: { label: 'Rejected', className: 'bg-red-100 text-red-800' },
    paid: { label: 'Paid', className: 'bg-green-100 text-green-800' },
    cancelled: { label: 'Cancelled', className: 'bg-gray-100 text-gray-500' },
  };
  return configs[status] ?? configs.pending_approval;
}

// ============================================================
// PAGINATION
// ============================================================

export function getPaginationRange(current: number, total: number, delta = 2) {
  const range: (number | 'ellipsis')[] = [];
  const left = Math.max(2, current - delta);
  const right = Math.min(total - 1, current + delta);

  range.push(1);
  if (left > 2) range.push('ellipsis');
  for (let i = left; i <= right; i++) range.push(i);
  if (right < total - 1) range.push('ellipsis');
  if (total > 1) range.push(total);

  return range;
}
