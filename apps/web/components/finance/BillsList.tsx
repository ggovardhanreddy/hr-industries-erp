'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';
import Link from 'next/link';
import {
  FileText, PlusCircle, Search, Filter,
  ChevronDown, ExternalLink,
} from 'lucide-react';
import {
  formatCurrency, formatDate, getBillStatusConfig,
  industryConfig,
} from '@/lib/utils';
import { cn } from '@/lib/utils';
import type { Industry } from '@hr-industries/types';

interface BillsListProps {
  companyId?: string;
}

type SortField = 'bill_date' | 'due_date' | 'total_amount' | 'outstanding';

async function fetchBills(
  companyId: string,
  filters: { status?: string; industry?: string; search?: string }
) {
  const supabase = createClient();
  let query = supabase
    .from('bills')
    .select(`
      id, bill_number, bill_date, due_date,
      total_amount, paid_amount, status, industry, description,
      suppliers(id, name)
    `)
    .eq('company_id', companyId)
    .order('bill_date', { ascending: false });

  if (filters.status) query = query.eq('status', filters.status);
  if (filters.industry) query = query.eq('industry', filters.industry as Industry);
  if (filters.search) query = query.or(`bill_number.ilike.%${filters.search}%,description.ilike.%${filters.search}%`);

  const { data } = await query.limit(100);
  return data || [];
}

const statuses = [
  { value: '', label: 'All Statuses' },
  { value: 'draft', label: 'Draft' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'paid', label: 'Paid' },
  { value: 'partial', label: 'Partial' },
  { value: 'overdue', label: 'Overdue' },
];

const industries = [
  { value: '', label: 'All Industries' },
  { value: 'dairy', label: 'Dairy' },
  { value: 'poultry', label: 'Poultry' },
  { value: 'paper', label: 'Paper' },
  { value: 'shared', label: 'Shared' },
];

export function BillsList({ companyId }: BillsListProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [industryFilter, setIndustryFilter] = useState('');

  const { data: bills, isLoading } = useQuery({
    queryKey: ['bills', companyId, statusFilter, industryFilter, search],
    queryFn: () => fetchBills(companyId!, {
      status: statusFilter || undefined,
      industry: industryFilter || undefined,
      search: search || undefined,
    }),
    enabled: !!companyId,
  });

  const totalOutstanding = bills?.reduce((sum, b) => sum + (b.total_amount - b.paid_amount), 0) ?? 0;
  const totalBills = bills?.length ?? 0;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Bills & Invoices</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {totalBills} bills · Outstanding: {formatCurrency(totalOutstanding)}
          </p>
        </div>
        <Link
          href="/bills/new"
          className="flex items-center gap-1.5 px-4 py-2 bg-brand-navy-900 hover:bg-brand-navy-800 text-white rounded-lg text-sm font-medium transition-colors"
        >
          <PlusCircle className="w-4 h-4" />
          New Bill
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search bill number, description..."
            className="w-full pl-9 pr-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-navy-500"
          />
        </div>

        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
          className="px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-sm text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-navy-500"
        >
          {statuses.map(s => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>

        <select
          value={industryFilter}
          onChange={e => setIndustryFilter(e.target.value)}
          className="px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-sm text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-navy-500"
        >
          {industries.map(i => (
            <option key={i.value} value={i.value}>{i.label}</option>
          ))}
        </select>
      </div>

      {/* Bills Table */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-navy-900 mx-auto" />
          </div>
        ) : bills && bills.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-100 dark:border-gray-700">
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Bill #</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Supplier</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Industry</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Date</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Due Date</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Total</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Outstanding</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Status</th>
                  <th className="text-center text-xs font-medium text-gray-500 px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                {bills.map((bill: any) => {
                  const statusCfg = getBillStatusConfig(bill.status);
                  const insCfg = industryConfig[bill.industry as keyof typeof industryConfig];
                  const outstanding = bill.total_amount - bill.paid_amount;
                  const isOverdue = bill.due_date &&
                    new Date(bill.due_date) < new Date() &&
                    bill.status !== 'paid' &&
                    bill.status !== 'cancelled';

                  return (
                    <tr key={bill.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-colors">
                      <td className="px-4 py-3">
                        <Link
                          href={`/bills/${bill.id}`}
                          className="font-mono font-medium text-brand-navy-700 dark:text-brand-navy-300 hover:underline"
                        >
                          {bill.bill_number}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/partners/suppliers/${bill.suppliers?.id}`}
                          className="text-gray-900 dark:text-white hover:text-brand-navy-700 font-medium"
                        >
                          {bill.suppliers?.name ?? '—'}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', insCfg?.badgeClass)}>
                          {insCfg?.label ?? bill.industry}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-500 dark:text-gray-400 whitespace-nowrap">
                        {formatDate(bill.bill_date)}
                      </td>
                      <td className={cn(
                        'px-4 py-3 whitespace-nowrap',
                        isOverdue ? 'text-red-600 dark:text-red-400 font-medium' : 'text-gray-500 dark:text-gray-400'
                      )}>
                        {bill.due_date ? formatDate(bill.due_date) : '—'}
                        {isOverdue && <span className="ml-1 text-xs">(Overdue)</span>}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-gray-900 dark:text-white whitespace-nowrap">
                        {formatCurrency(bill.total_amount)}
                      </td>
                      <td className={cn(
                        'px-4 py-3 text-right font-mono font-semibold whitespace-nowrap',
                        outstanding > 0 ? 'text-orange-600 dark:text-orange-400' : 'text-green-600 dark:text-green-400'
                      )}>
                        {formatCurrency(outstanding)}
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', statusCfg.className)}>
                          {statusCfg.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Link
                          href={`/bills/${bill.id}`}
                          className="inline-flex items-center gap-1 text-xs text-brand-navy-600 hover:text-brand-navy-800 dark:text-brand-navy-400"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          View
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center">
            <FileText className="w-10 h-10 text-gray-200 dark:text-gray-700 mx-auto mb-3" />
            <p className="text-sm text-gray-500 dark:text-gray-400">No bills found</p>
            <Link href="/bills/new" className="text-xs text-brand-navy-600 hover:underline mt-2 inline-block">
              Create your first bill
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
