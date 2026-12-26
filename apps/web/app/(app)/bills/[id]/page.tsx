export const runtime = 'edge';

import { serverApi, isMissing, ApiError } from '@/lib/api/server';
import { LoadFailure } from '@/components/shared/LoadFailure';
import { getServerUser } from '@/lib/api/server';
import { redirect, notFound } from 'next/navigation';
import Link from 'next/link';
import type { Metadata } from 'next';
import { ApproveBillButton } from '@/components/finance/ApproveBillButton';

export const metadata: Metadata = { title: 'Bill Details' };

function formatINR(amount: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(amount);
}

function formatDate(dateStr: string | null | undefined) {
  if (!dateStr) return '—';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date(dateStr));
  } catch {
    return dateStr;
  }
}

const statusStyles: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
  pending: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
  approved: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  paid: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
  partial: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300',
  overdue: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
  cancelled: 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-500',
};

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function BillDetailPage({ params }: PageProps) {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');

  const { id } = await params;

  let bill: any;
  try {
    const res = await serverApi<any>(`/api/v1/finance/bills/${id}`);
    bill = res?.data ?? res;
  } catch (err: any) {
    if (isMissing(err)) notFound();
    return <LoadFailure what="bill" reason={err instanceof ApiError ? `${err.status} ${err.message}` : String(err?.message ?? err)} backHref="/bills" backLabel="Back to Bills" />;
  }

  if (!bill) notFound();

  const outstanding = (bill.total_amount ?? 0) - (bill.paid_amount ?? 0);
  const isOverdue =
    bill.due_date &&
    new Date(bill.due_date) < new Date() &&
    bill.status !== 'paid' &&
    bill.status !== 'cancelled';

  const statusClass =
    statusStyles[bill.status as string] ?? 'bg-gray-100 text-gray-600';

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      {/* Breadcrumb */}
      <nav className="text-xs text-gray-400 flex items-center gap-1">
        <Link href="/bills" className="hover:text-[#142B45] dark:hover:text-blue-300 transition-colors">
          Bills
        </Link>
        <span>/</span>
        <span className="text-gray-600 dark:text-gray-300 font-mono">{bill.bill_number}</span>
      </nav>

      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white font-mono">
            {bill.bill_number}
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {bill.description || 'No description'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span
            className={`text-sm px-3 py-1 rounded-full font-semibold capitalize ${statusClass}`}
          >
            {bill.status}
          </span>
          {bill.status === 'pending' && (
            <ApproveBillButton billId={id} />
          )}
        </div>
      </div>

      {/* Key details */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Supplier */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
          <p className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-2">Supplier</p>
          <p className="text-base font-semibold text-gray-900 dark:text-white">
            {bill.suppliers?.name ?? bill.supplier_name ?? '—'}
          </p>
          {bill.suppliers?.phone && (
            <p className="text-xs text-gray-500 mt-0.5">{bill.suppliers.phone}</p>
          )}
        </div>

        {/* Industry */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
          <p className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-2">Industry</p>
          <p className="text-base font-semibold text-gray-900 dark:text-white capitalize">
            {bill.industry ?? '—'}
          </p>
        </div>

        {/* Bill Date */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
          <p className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-2">Bill Date</p>
          <p className="text-base font-semibold text-gray-900 dark:text-white">
            {formatDate(bill.bill_date)}
          </p>
        </div>

        {/* Due Date */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
          <p className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-2">Due Date</p>
          <p
            className={`text-base font-semibold ${
              isOverdue
                ? 'text-red-600 dark:text-red-400'
                : 'text-gray-900 dark:text-white'
            }`}
          >
            {formatDate(bill.due_date)}
            {isOverdue && (
              <span className="ml-2 text-xs font-normal">(Overdue)</span>
            )}
          </p>
        </div>
      </div>

      {/* Amounts */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-50 dark:border-gray-800">
          <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">Amount Breakdown</p>
        </div>
        <div className="divide-y divide-gray-50 dark:divide-gray-800">
          <div className="flex justify-between items-center px-5 py-3">
            <span className="text-sm text-gray-600 dark:text-gray-400">Subtotal</span>
            <span className="text-sm font-mono font-semibold text-gray-900 dark:text-white">
              {formatINR(bill.subtotal ?? 0)}
            </span>
          </div>
          <div className="flex justify-between items-center px-5 py-3">
            <span className="text-sm text-gray-600 dark:text-gray-400">Tax</span>
            <span className="text-sm font-mono font-semibold text-gray-900 dark:text-white">
              {formatINR(bill.tax_amount ?? 0)}
            </span>
          </div>
          <div className="flex justify-between items-center px-5 py-3 bg-gray-50 dark:bg-gray-800/50">
            <span className="text-sm font-semibold text-gray-900 dark:text-white">Total</span>
            <span className="text-lg font-bold font-mono text-[#142B45] dark:text-blue-300">
              {formatINR(bill.total_amount ?? 0)}
            </span>
          </div>
          <div className="flex justify-between items-center px-5 py-3">
            <span className="text-sm text-gray-600 dark:text-gray-400">Paid</span>
            <span className="text-sm font-mono font-semibold text-green-600 dark:text-green-400">
              {formatINR(bill.paid_amount ?? 0)}
            </span>
          </div>
          <div className="flex justify-between items-center px-5 py-3">
            <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">Outstanding</span>
            <span
              className={`text-base font-bold font-mono ${
                outstanding > 0
                  ? 'text-orange-600 dark:text-orange-400'
                  : 'text-green-600 dark:text-green-400'
              }`}
            >
              {formatINR(outstanding)}
            </span>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="flex justify-end">
        <Link
          href="/bills"
          className="text-sm text-gray-500 dark:text-gray-400 hover:text-[#142B45] dark:hover:text-blue-300 transition-colors"
        >
          ← Back to Bills
        </Link>
      </div>
    </div>
  );
}
