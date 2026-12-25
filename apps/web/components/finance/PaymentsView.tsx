'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { CreditCard, CheckCircle, XCircle, PlusCircle } from 'lucide-react';
import { formatCurrency, formatDate, getPaymentStatusConfig, cn } from '@/lib/utils';
import { CreatePaymentModal } from './CreatePaymentModal';

type PaymentFilter = 'all' | 'pending_approval' | 'approved' | 'paid';

const filterTabs: { value: PaymentFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'pending_approval', label: 'Pending Approval' },
  { value: 'approved', label: 'Approved' },
  { value: 'paid', label: 'Paid' },
];

const paymentTypeBadge: Record<string, string> = {
  outgoing: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
  incoming: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
};

export function PaymentsView() {
  const [activeFilter, setActiveFilter] = useState<PaymentFilter>('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ['payments'],
    queryFn: () => api.get<any>('/api/v1/finance/payments'),
  });

  const allPayments: any[] = Array.isArray(data) ? data : (data as any)?.data || [];

  const payments = activeFilter === 'all'
    ? allPayments
    : allPayments.filter(p => p.status === activeFilter);

  const approveMutation = useMutation({
    mutationFn: ({ id, vote, comment }: { id: string; vote: 'approve' | 'reject'; comment?: string }) =>
      api.post<any>(`/api/v1/finance/payments/${id}/approve`, { vote, comment }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payments'] });
    },
  });

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <CreditCard className="w-6 h-6 text-[#142B45] dark:text-blue-300" />
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Payments</h1>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Manage outgoing and incoming payments, approve pending requests
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-1.5 px-4 py-2 bg-[#142B45] hover:bg-[#1a3659] text-white rounded-lg text-sm font-medium transition-colors"
        >
          <PlusCircle className="w-4 h-4" />
          New Payment
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-1 p-1 bg-gray-100 dark:bg-gray-800 rounded-lg w-fit flex-wrap">
        {filterTabs.map(tab => (
          <button
            key={tab.value}
            onClick={() => setActiveFilter(tab.value)}
            className={cn(
              'px-4 py-1.5 rounded-md text-sm font-medium transition-colors',
              activeFilter === tab.value
                ? 'bg-white dark:bg-gray-900 text-gray-900 dark:text-white shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
            )}
          >
            {tab.label}
            {tab.value !== 'all' && (
              <span className="ml-1.5 text-xs text-gray-400">
                ({allPayments.filter(p => p.status === tab.value).length})
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
        {isLoading ? (
          <div className="p-8 flex justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#142B45]" />
          </div>
        ) : error ? (
          <div className="p-8 text-center text-red-500 text-sm">Failed to load payments.</div>
        ) : payments.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-100 dark:border-gray-700">
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Payment #</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Type</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Amount</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Date</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Description</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Status</th>
                  <th className="text-center text-xs font-medium text-gray-500 px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                {payments.map((payment: any) => {
                  const statusCfg = getPaymentStatusConfig(payment.status);
                  const typeLower = (payment.payment_type ?? '').toLowerCase();
                  return (
                    <tr key={payment.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs font-medium text-[#142B45] dark:text-blue-300">
                        {payment.payment_number}
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn(
                          'text-xs px-2 py-0.5 rounded-full font-medium capitalize',
                          paymentTypeBadge[typeLower] ?? 'bg-gray-100 text-gray-600'
                        )}>
                          {typeLower === 'outgoing' ? '↑ Outgoing' : typeLower === 'incoming' ? '↓ Incoming' : payment.payment_type}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-gray-900 dark:text-white">
                        {formatCurrency(payment.amount ?? 0)}
                      </td>
                      <td className="px-4 py-3 text-gray-500 dark:text-gray-400 whitespace-nowrap">
                        {payment.payment_date ? formatDate(payment.payment_date) : '—'}
                      </td>
                      <td className="px-4 py-3 text-gray-600 dark:text-gray-300 max-w-xs truncate">
                        {payment.description ?? '—'}
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', statusCfg.className)}>
                          {statusCfg.label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {payment.status === 'pending_approval' && (
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => approveMutation.mutate({ id: payment.id, vote: 'approve' })}
                              disabled={approveMutation.isPending}
                              className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-md bg-green-50 hover:bg-green-100 dark:bg-green-900/20 dark:hover:bg-green-900/30 text-green-700 dark:text-green-400 font-medium transition-colors disabled:opacity-50"
                            >
                              <CheckCircle className="w-3.5 h-3.5" />
                              Approve
                            </button>
                            <button
                              onClick={() => approveMutation.mutate({ id: payment.id, vote: 'reject' })}
                              disabled={approveMutation.isPending}
                              className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-md bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:hover:bg-red-900/30 text-red-700 dark:text-red-400 font-medium transition-colors disabled:opacity-50"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Reject
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center">
            <CreditCard className="w-10 h-10 text-gray-200 dark:text-gray-700 mx-auto mb-3" />
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {activeFilter !== 'all' ? `No ${activeFilter.replace('_', ' ')} payments.` : 'No payments found.'}
            </p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="text-xs text-[#142B45] dark:text-blue-400 hover:underline mt-2 inline-block"
            >
              Record a payment
            </button>
          </div>
        )}
      </div>

      <CreatePaymentModal isOpen={showCreateModal} onClose={() => setShowCreateModal(false)} />
    </div>
  );
}
