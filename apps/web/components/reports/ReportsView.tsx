'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { BarChart3, TrendingUp, TrendingDown, DollarSign } from 'lucide-react';
import { formatCompactCurrency, cn } from '@/lib/utils';
import { ExcelReportsPanel } from './ExcelReportsPanel';
import { PrintReportButton } from './PrintableReport';

const industries = ['dairy', 'poultry', 'paper'] as const;

const industryMeta: Record<string, { label: string; emoji: string; color: string; border: string }> = {
  dairy:   { label: 'Dairy',   emoji: '🐄', color: 'text-amber-700 dark:text-amber-400',   border: 'border-amber-100 dark:border-amber-900/30' },
  poultry: { label: 'Poultry', emoji: '🐔', color: 'text-purple-700 dark:text-purple-400', border: 'border-purple-100 dark:border-purple-900/30' },
  paper:   { label: 'Paper',   emoji: '📤', color: 'text-emerald-700 dark:text-emerald-400', border: 'border-emerald-100 dark:border-emerald-900/30' },
};

export function ReportsView() {
  const { data: summaryData, isLoading: summaryLoading } = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: () => api.get<any>('/api/v1/dashboard/summary'),
  });

  const { data: monthlyData, isLoading: monthlyLoading } = useQuery({
    queryKey: ['dashboard-monthly'],
    queryFn: () => api.get<any>('/api/v1/dashboard/monthly'),
  });

  const { data: dairyData } = useQuery({
    queryKey: ['industry-report', 'dairy'],
    queryFn: () => api.get<any>('/api/v1/dashboard/industry/dairy'),
  });
  const { data: poultryData } = useQuery({
    queryKey: ['industry-report', 'poultry'],
    queryFn: () => api.get<any>('/api/v1/dashboard/industry/poultry'),
  });
  const { data: paperData } = useQuery({
    queryKey: ['industry-report', 'paper'],
    queryFn: () => api.get<any>('/api/v1/dashboard/industry/paper'),
  });

  const summary = (summaryData as any)?.data ?? {};
  const totalRevenue = summary.total_revenue ?? 0;
  const totalExpenses = summary.total_expenses ?? 0;
  const netProfit = totalRevenue - totalExpenses;
  const cashBalance = summary.cash_balance ?? 0;

  const monthly: any[] = Array.isArray((monthlyData as any)?.data)
    ? (monthlyData as any).data
    : Array.isArray(monthlyData)
    ? monthlyData
    : [];
  const last6 = monthly.slice(-6);

  const industryDataMap: Record<string, any> = {
    dairy:   (dairyData as any)?.data ?? {},
    poultry: (poultryData as any)?.data ?? {},
    paper:   (paperData as any)?.data ?? {},
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-[#142B45] dark:text-blue-300" />
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Reports & Analytics</h1>
          </div>
          <PrintReportButton />
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Financial performance across all HR Industries units
        </p>
      </div>

      {/* P&L Summary */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
        <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">
          Profit & Loss Summary
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-green-500" />
              Total Revenue
            </p>
            <p className="text-xl font-bold text-green-700 dark:text-green-400 mt-1">
              {summaryLoading ? '—' : formatCompactCurrency(totalRevenue)}
            </p>
          </div>
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1">
              <TrendingDown className="w-3.5 h-3.5 text-red-500" />
              Total Expenses
            </p>
            <p className="text-xl font-bold text-red-600 dark:text-red-400 mt-1">
              {summaryLoading ? '—' : formatCompactCurrency(totalExpenses)}
            </p>
          </div>
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1">
              <DollarSign className="w-3.5 h-3.5 text-blue-500" />
              Net Profit
            </p>
            <p className={cn(
              'text-xl font-bold mt-1',
              netProfit >= 0 ? 'text-blue-700 dark:text-blue-400' : 'text-red-600 dark:text-red-400'
            )}>
              {summaryLoading ? '—' : formatCompactCurrency(netProfit)}
            </p>
          </div>
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400">Cash Balance</p>
            <p className="text-xl font-bold text-gray-900 dark:text-white mt-1">
              {summaryLoading ? '—' : formatCompactCurrency(cashBalance)}
            </p>
          </div>
        </div>
      </div>

      {/* Industry Performance */}
      <div>
        <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">
          Industry Performance
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {industries.map(ind => {
            const meta = industryMeta[ind];
            const indData = industryDataMap[ind];
            const rev = indData?.revenue ?? 0;
            const exp = indData?.expenses ?? 0;
            const profit = rev - exp;
            return (
              <div
                key={ind}
                className={cn(
                  'bg-white dark:bg-gray-900 rounded-xl border p-5',
                  meta.border
                )}
              >
                <div className="flex items-center gap-2 mb-4">
                  <span className="text-xl">{meta.emoji}</span>
                  <h3 className={cn('font-semibold text-sm', meta.color)}>{meta.label}</h3>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-500 dark:text-gray-400">Revenue</span>
                    <span className="font-semibold text-green-700 dark:text-green-400">
                      {formatCompactCurrency(rev)}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-500 dark:text-gray-400">Expenses</span>
                    <span className="font-semibold text-red-600 dark:text-red-400">
                      {formatCompactCurrency(exp)}
                    </span>
                  </div>
                  <div className="border-t border-gray-100 dark:border-gray-700 pt-2 flex justify-between text-sm">
                    <span className="text-gray-700 dark:text-gray-300 font-medium">Profit</span>
                    <span className={cn(
                      'font-bold',
                      profit >= 0 ? 'text-blue-700 dark:text-blue-400' : 'text-red-600 dark:text-red-400'
                    )}>
                      {formatCompactCurrency(profit)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Monthly Trend */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
        <div className="p-4 border-b border-gray-100 dark:border-gray-800">
          <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300">Monthly Trend (Last 6 Months)</h2>
        </div>
        {monthlyLoading ? (
          <div className="p-4 space-y-3">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="animate-pulse h-8 bg-gray-100 dark:bg-gray-800 rounded" />
            ))}
          </div>
        ) : last6.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-100 dark:border-gray-700">
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Month</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Revenue</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Expenses</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                {last6.map((row: any, i: number) => {
                  const profit = (row.revenue ?? 0) - (row.expenses ?? 0);
                  return (
                    <tr key={i} className="hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-colors">
                      <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{row.month}</td>
                      <td className="px-4 py-3 text-right font-mono text-green-700 dark:text-green-400 font-semibold">
                        {formatCompactCurrency(row.revenue ?? 0)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-red-600 dark:text-red-400 font-semibold">
                        {formatCompactCurrency(row.expenses ?? 0)}
                      </td>
                      <td className={cn(
                        'px-4 py-3 text-right font-mono font-bold',
                        profit >= 0 ? 'text-blue-700 dark:text-blue-400' : 'text-red-600 dark:text-red-400'
                      )}>
                        {formatCompactCurrency(profit)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-8 text-center text-sm text-gray-400">No monthly data available.</div>
        )}
      </div>

      {/* ── Excel Reports ─────────────────────────────────────────────────── */}
      <div className="mt-6">
        <div className="flex items-center gap-2 mb-4">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Download Excel Reports</h2>
          <span className="text-xs bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 px-2 py-0.5 rounded-full font-medium">
            .xlsx
          </span>
        </div>
        <ExcelReportsPanel />
      </div>
    </div>
  );
}
