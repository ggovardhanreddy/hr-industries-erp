'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { DollarSign, SendHorizonal, TrendingUp, TrendingDown } from 'lucide-react';
import { formatCurrency, formatDate, cn, industryConfig } from '@/lib/utils';
import { AddTransactionModal } from './AddTransactionModal';

type TxFilter = 'all' | 'draft' | 'posted';

const filterTabs: { value: TxFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'draft', label: 'Draft' },
  { value: 'posted', label: 'Posted' },
];

const statusBadge: Record<string, string> = {
  draft:  'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
  posted: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
};

export function TransactionsView() {
  const [activeFilter, setActiveFilter] = useState<TxFilter>('all');
  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState<'income' | 'expense'>('income');
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ['finance-transactions'],
    queryFn: () => api.get<any>('/api/v1/finance/transactions'),
  });

  const allTransactions: any[] = Array.isArray(data) ? data : (data as any)?.data || [];

  const transactions = activeFilter === 'all'
    ? allTransactions
    : allTransactions.filter(t => t.status === activeFilter);

  const postMutation = useMutation({
    mutationFn: (txId: string) =>
      api.post<any>(`/api/v1/finance/transactions/${txId}/post`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['finance-transactions'] });
    },
  });

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <DollarSign className="w-6 h-6 text-[#142B45] dark:text-blue-300" />
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Income &amp; Expenses</h1>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Financial transactions and accounting entries
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => { setModalType('income'); setShowModal(true); }}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#176B4A] hover:bg-[#1a7a56] text-white rounded-lg text-sm font-medium transition-colors"
          >
            <TrendingUp className="w-4 h-4" />
            Add Income
          </button>
          <button
            onClick={() => { setModalType('expense'); setShowModal(true); }}
            className="flex items-center gap-1.5 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-medium transition-colors"
          >
            <TrendingDown className="w-4 h-4" />
            Add Expense
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-1 p-1 bg-gray-100 dark:bg-gray-800 rounded-lg w-fit">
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
                ({allTransactions.filter(t => t.status === tab.value).length})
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
          <div className="p-8 text-center text-red-500 text-sm">Failed to load transactions.</div>
        ) : transactions.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-100 dark:border-gray-700">
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Entry #</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Date</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Description</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Industry</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Status</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Debit</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Credit</th>
                  <th className="text-center text-xs font-medium text-gray-500 px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                {transactions.map((tx: any) => {
                  const insCfg = tx.industry
                    ? industryConfig[tx.industry as keyof typeof industryConfig]
                    : null;
                  return (
                    <tr key={tx.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs font-medium text-[#142B45] dark:text-blue-300">
                        {tx.entry_number}
                      </td>
                      <td className="px-4 py-3 text-gray-500 dark:text-gray-400 whitespace-nowrap">
                        {tx.entry_date ? formatDate(tx.entry_date) : '—'}
                      </td>
                      <td className="px-4 py-3 text-gray-700 dark:text-gray-300 max-w-xs">
                        <p className="truncate">{tx.description ?? '—'}</p>
                      </td>
                      <td className="px-4 py-3">
                        {insCfg ? (
                          <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', insCfg.badgeClass)}>
                            {insCfg.label}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400 capitalize">{tx.industry ?? '—'}</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn(
                          'text-xs px-2 py-0.5 rounded-full font-medium capitalize',
                          statusBadge[tx.status] ?? 'bg-gray-100 text-gray-600'
                        )}>
                          {tx.status ?? '—'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-gray-900 dark:text-white">
                        {formatCurrency(tx.total_debit ?? 0)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-gray-900 dark:text-white">
                        {formatCurrency(tx.total_credit ?? 0)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {tx.status === 'draft' && (
                          <button
                            onClick={() => postMutation.mutate(tx.id)}
                            disabled={postMutation.isPending}
                            className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-md bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/20 dark:hover:bg-blue-900/30 text-blue-700 dark:text-blue-400 font-medium transition-colors disabled:opacity-50"
                          >
                            <SendHorizonal className="w-3.5 h-3.5" />
                            Post
                          </button>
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
            <DollarSign className="w-10 h-10 text-gray-200 dark:text-gray-700 mx-auto mb-3" />
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {activeFilter !== 'all' ? `No ${activeFilter} transactions.` : 'No transactions found.'}
            </p>
            <div className="flex justify-center gap-3 mt-2">
              <button
                onClick={() => { setModalType('income'); setShowModal(true); }}
                className="text-xs text-[#176B4A] dark:text-green-400 hover:underline"
              >
                + Add income
              </button>
              <button
                onClick={() => { setModalType('expense'); setShowModal(true); }}
                className="text-xs text-red-600 dark:text-red-400 hover:underline"
              >
                + Add expense
              </button>
            </div>
          </div>
        )}
      </div>

      <AddTransactionModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        defaultType={modalType}
      />
    </div>
  );
}
