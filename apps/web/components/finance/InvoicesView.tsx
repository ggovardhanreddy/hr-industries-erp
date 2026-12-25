'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { FileText, PlusCircle } from 'lucide-react';
import { formatCurrency, formatDate, getBillStatusConfig, cn, industryConfig } from '@/lib/utils';
import { CreateInvoiceModal } from './CreateInvoiceModal';

export function InvoicesView() {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const { data, isLoading, error } = useQuery({
    queryKey: ['finance-invoices'],
    queryFn: () => api.get<any>('/api/v1/finance/invoices'),
  });

  const invoices: any[] = Array.isArray(data) ? data : (data as any)?.data || [];

  const totalOutstanding = invoices.reduce(
    (sum, inv) => sum + Math.max(0, (inv.total_amount ?? 0) - (inv.paid_amount ?? 0)),
    0
  );

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <FileText className="w-6 h-6 text-[#142B45] dark:text-blue-300" />
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Invoices (Receivables)</h1>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {invoices.length} invoices · Outstanding: {formatCurrency(totalOutstanding)}
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-1.5 px-4 py-2 bg-[#176B4A] hover:bg-[#1a7a56] text-white rounded-lg text-sm font-medium transition-colors"
        >
          <PlusCircle className="w-4 h-4" />
          Create Invoice
        </button>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
        {isLoading ? (
          <div className="p-8 flex justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#142B45]" />
          </div>
        ) : error ? (
          <div className="p-8 text-center text-red-500 text-sm">Failed to load invoices.</div>
        ) : invoices.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-100 dark:border-gray-700">
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Invoice #</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Customer</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Industry</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Invoice Date</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Due Date</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Total</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Paid</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Outstanding</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                {invoices.map((invoice: any) => {
                  const statusCfg = getBillStatusConfig(invoice.status);
                  const insCfg = invoice.industry
                    ? industryConfig[invoice.industry as keyof typeof industryConfig]
                    : null;
                  const outstanding = (invoice.total_amount ?? 0) - (invoice.paid_amount ?? 0);
                  const isOverdue = invoice.due_date &&
                    new Date(invoice.due_date) < new Date() &&
                    invoice.status !== 'paid' &&
                    invoice.status !== 'cancelled';

                  return (
                    <tr key={invoice.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs font-medium text-[#142B45] dark:text-blue-300">
                        {invoice.invoice_number}
                      </td>
                      <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">
                        {invoice.customer_name ?? '—'}
                      </td>
                      <td className="px-4 py-3">
                        {insCfg ? (
                          <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', insCfg.badgeClass)}>
                            {insCfg.label}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400 capitalize">{invoice.industry ?? '—'}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-gray-500 dark:text-gray-400 whitespace-nowrap">
                        {invoice.invoice_date ? formatDate(invoice.invoice_date) : '—'}
                      </td>
                      <td className={cn(
                        'px-4 py-3 whitespace-nowrap',
                        isOverdue ? 'text-red-600 dark:text-red-400 font-medium' : 'text-gray-500 dark:text-gray-400'
                      )}>
                        {invoice.due_date ? formatDate(invoice.due_date) : '—'}
                        {isOverdue && <span className="ml-1 text-xs">(Overdue)</span>}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-gray-900 dark:text-white">
                        {formatCurrency(invoice.total_amount ?? 0)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-green-600 dark:text-green-400">
                        {formatCurrency(invoice.paid_amount ?? 0)}
                      </td>
                      <td className={cn(
                        'px-4 py-3 text-right font-mono font-semibold',
                        outstanding > 0 ? 'text-orange-600 dark:text-orange-400' : 'text-green-600 dark:text-green-400'
                      )}>
                        {formatCurrency(outstanding)}
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', statusCfg.className)}>
                          {statusCfg.label}
                        </span>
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
            <p className="text-sm text-gray-500 dark:text-gray-400">No invoices found.</p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="text-xs text-[#176B4A] dark:text-green-400 hover:underline mt-2 inline-block"
            >
              Create your first invoice
            </button>
          </div>
        )}
      </div>

      <CreateInvoiceModal isOpen={showCreateModal} onClose={() => setShowCreateModal(false)} />
    </div>
  );
}
