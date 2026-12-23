'use client';

import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';
import Link from 'next/link';
import { formatDate, formatCurrency, getBillStatusConfig, industryConfig } from '@/lib/utils';
import { cn } from '@/lib/utils';

interface RecentTransactionsTableProps {
  companyId?: string;
}

async function fetchRecentTransactions(companyId: string) {
  const supabase = createClient();
  const { data } = await supabase
    .from('journal_entries')
    .select('id, entry_number, entry_date, description, industry, total_debit, status, reference_type')
    .eq('company_id', companyId)
    .eq('status', 'posted')
    .order('entry_date', { ascending: false })
    .limit(10);
  return data || [];
}

export function RecentTransactionsTable({ companyId }: RecentTransactionsTableProps) {
  const { data, isLoading } = useQuery({
    queryKey: ['recent-transactions', companyId],
    queryFn: () => fetchRecentTransactions(companyId!),
    enabled: !!companyId,
  });

  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
      <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
        <h3 className="font-semibold text-gray-900 dark:text-white text-sm">
          Recent Transactions
        </h3>
        <Link href="/finance/journals" className="text-xs text-brand-navy-600 hover:underline">
          View all
        </Link>
      </div>

      {isLoading ? (
        <div className="p-4 space-y-3">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="animate-pulse flex gap-3">
              <div className="h-4 bg-gray-100 dark:bg-gray-800 rounded w-24" />
              <div className="h-4 bg-gray-100 dark:bg-gray-800 rounded flex-1" />
              <div className="h-4 bg-gray-100 dark:bg-gray-800 rounded w-20" />
            </div>
          ))}
        </div>
      ) : data && data.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-50 dark:border-gray-800">
                <th className="text-left text-xs font-medium text-gray-400 px-4 py-2.5">Date</th>
                <th className="text-left text-xs font-medium text-gray-400 px-4 py-2.5">Description</th>
                <th className="text-left text-xs font-medium text-gray-400 px-4 py-2.5">Industry</th>
                <th className="text-right text-xs font-medium text-gray-400 px-4 py-2.5">Amount</th>
              </tr>
            </thead>
            <tbody>
              {data.map((entry) => {
                const cfg = industryConfig[entry.industry as keyof typeof industryConfig];
                return (
                  <tr key={entry.id} className="border-b border-gray-50 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                    <td className="px-4 py-2.5 text-gray-500 dark:text-gray-400 whitespace-nowrap text-xs">
                      {formatDate(entry.entry_date)}
                    </td>
                    <td className="px-4 py-2.5">
                      <Link href={`/finance/journals/${entry.id}`} className="text-gray-900 dark:text-white hover:text-brand-navy-700 dark:hover:text-brand-navy-300 font-medium truncate max-w-48 block">
                        {entry.description}
                      </Link>
                      <span className="text-xs text-gray-400">{entry.entry_number}</span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', cfg?.badgeClass)}>
                        {cfg?.label ?? entry.industry}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold text-gray-900 dark:text-white whitespace-nowrap">
                      {formatCurrency(entry.total_debit)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="p-8 text-center">
          <p className="text-sm text-gray-400">No transactions yet</p>
          <Link href="/finance/journals" className="text-xs text-brand-navy-600 hover:underline mt-1 inline-block">
            Create your first journal entry
          </Link>
        </div>
      )}
    </div>
  );
}
