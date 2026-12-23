'use client';

import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';
import Link from 'next/link';
import { formatCurrency } from '@/lib/utils';
import { Landmark, ArrowUpRight, ArrowDownLeft } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CashBalanceWidgetProps {
  companyId?: string;
}

async function fetchBankAccounts(companyId: string) {
  const supabase = createClient();
  const { data } = await supabase
    .from('bank_accounts')
    .select('id, name, account_type, current_balance')
    .eq('company_id', companyId)
    .eq('is_active', true)
    .order('account_type');
  return data || [];
}

export function CashBalanceWidget({ companyId }: CashBalanceWidgetProps) {
  const { data, isLoading } = useQuery({
    queryKey: ['bank-balances-widget', companyId],
    queryFn: () => fetchBankAccounts(companyId!),
    enabled: !!companyId,
  });

  const total = data?.reduce((sum, acc) => sum + acc.current_balance, 0) ?? 0;

  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
      <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
        <div className="flex items-center gap-2">
          <Landmark className="w-4 h-4 text-brand-navy-700 dark:text-brand-navy-400" />
          <h3 className="font-semibold text-gray-900 dark:text-white text-sm">
            Bank & Cash
          </h3>
        </div>
        <Link href="/bank" className="text-xs text-brand-navy-600 hover:underline">
          Manage
        </Link>
      </div>

      <div className="p-4">
        <div className="text-center mb-3">
          <p className="text-xs text-gray-400">Total Balance</p>
          <p className="text-2xl font-bold tabular-nums text-gray-900 dark:text-white">
            {formatCurrency(total)}
          </p>
        </div>

        {isLoading ? (
          <div className="space-y-2">
            {[...Array(2)].map((_, i) => (
              <div key={i} className="animate-pulse h-10 bg-gray-100 dark:bg-gray-800 rounded" />
            ))}
          </div>
        ) : data && data.length > 0 ? (
          <div className="space-y-2">
            {data.map((account) => (
              <div
                key={account.id}
                className="flex items-center justify-between p-2 rounded-lg bg-gray-50 dark:bg-gray-800/50"
              >
                <div className="flex items-center gap-2">
                  <div className={cn(
                    'w-6 h-6 rounded-full flex items-center justify-center',
                    account.account_type === 'cash'
                      ? 'bg-green-100 text-green-600'
                      : 'bg-blue-100 text-blue-600'
                  )}>
                    {account.account_type === 'cash' ? (
                      <ArrowDownLeft className="w-3.5 h-3.5" />
                    ) : (
                      <Landmark className="w-3 h-3" />
                    )}
                  </div>
                  <span className="text-xs font-medium text-gray-700 dark:text-gray-300 truncate max-w-28">
                    {account.name}
                  </span>
                </div>
                <span className={cn(
                  'text-sm font-mono font-semibold',
                  account.current_balance >= 0
                    ? 'text-gray-900 dark:text-white'
                    : 'text-red-600 dark:text-red-400'
                )}>
                  {formatCurrency(account.current_balance)}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-2">
            <p className="text-xs text-gray-400">No accounts configured</p>
            <Link href="/bank" className="text-xs text-brand-navy-600 hover:underline mt-1 inline-block">
              Add bank account
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
