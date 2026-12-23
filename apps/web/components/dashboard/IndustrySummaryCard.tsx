'use client';

import Link from 'next/link';
import { TrendingUp } from 'lucide-react';
import type { Industry } from '@hr-industries/types';
import { industryConfig, formatCompactCurrency } from '@/lib/utils';
import { cn } from '@/lib/utils';
import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';

interface IndustrySummaryCardProps {
  industry: Industry;
  companyId?: string;
}

async function fetchIndustrySummary(companyId: string, industry: Industry) {
  const supabase = createClient();
  const { data } = await supabase.rpc('get_industry_summary', {
    p_company_id: companyId,
    p_industry: industry,
  });
  return data;
}

const industryIcons: Record<string, string> = {
  dairy: '🐄',
  poultry: '🐓',
  paper: '📄',
};

export function IndustrySummaryCard({ industry, companyId }: IndustrySummaryCardProps) {
  const config = industryConfig[industry];
  const { data, isLoading } = useQuery({
    queryKey: ['industry-summary', companyId, industry],
    queryFn: () => fetchIndustrySummary(companyId!, industry),
    enabled: !!companyId,
  });

  const summary = data || { revenue: 0, expenses: 0, net_profit: 0 };
  const href = `/${industry === 'shared' ? 'finance' : industry}`;

  return (
    <Link href={href}>
      <div className={cn(
        'rounded-xl border p-3.5 hover:shadow-sm transition-shadow cursor-pointer',
        config.bgClass, config.borderClass
      )}>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <span className="text-lg">{industryIcons[industry]}</span>
            <span className={cn('text-sm font-semibold', config.textClass)}>
              {config.label}
            </span>
          </div>
          <TrendingUp className={cn('w-4 h-4', config.textClass)} />
        </div>
        {isLoading ? (
          <div className="animate-pulse space-y-1.5">
            <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-3/4" />
            <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/2" />
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2 text-center mt-2">
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400">Revenue</p>
              <p className={cn('text-sm font-bold tabular-nums', config.textClass)}>
                {formatCompactCurrency(summary.revenue)}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400">Expenses</p>
              <p className="text-sm font-bold tabular-nums text-gray-700 dark:text-gray-300">
                {formatCompactCurrency(summary.expenses)}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400">Profit</p>
              <p className={cn(
                'text-sm font-bold tabular-nums',
                summary.net_profit >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'
              )}>
                {formatCompactCurrency(summary.net_profit)}
              </p>
            </div>
          </div>
        )}
      </div>
    </Link>
  );
}
