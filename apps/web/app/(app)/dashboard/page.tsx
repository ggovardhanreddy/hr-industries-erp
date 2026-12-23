export const runtime = 'edge';

import { createClient } from '@/lib/supabase/server';
import { DashboardMetricCard } from '@/components/dashboard/DashboardMetricCard';
import { IndustrySummaryCard } from '@/components/dashboard/IndustrySummaryCard';
import { RecentTransactionsTable } from '@/components/dashboard/RecentTransactionsTable';
import { PendingApprovalsWidget } from '@/components/dashboard/PendingApprovalsWidget';
import { CashBalanceWidget } from '@/components/dashboard/CashBalanceWidget';
import { RevenueExpenseChart } from '@/components/dashboard/RevenueExpenseChart';
import {
  TrendingUp, TrendingDown, Wallet, AlertTriangle,
  CheckSquare, ReceiptText, Scale,
} from 'lucide-react';
import { formatCompactCurrency } from '@/lib/utils';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Dashboard' };

export default async function DashboardPage() {
  const supabase = await createClient();

  // Get company info
  const { data: { user } } = await supabase.auth.getUser();
  const { data: partner } = await supabase
    .from('partners')
    .select('*, companies(*)')
    .eq('user_id', user?.id)
    .single();

  // Dashboard summary from DB function
  const { data: summary } = await supabase.rpc('get_dashboard_summary', {
    p_company_id: partner?.company_id,
  });

  const metrics = summary || {
    total_revenue: 0,
    total_expenses: 0,
    net_profit: 0,
    cash_balance: 0,
    receivables: 0,
    payables: 0,
    pending_approvals: 0,
    bills_due: 0,
  };

  return (
    <div className="p-6 space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          Dashboard
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          {partner?.companies?.name ?? 'HR Industries'} · Financial Overview
        </p>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <DashboardMetricCard
          title="Total Revenue"
          value={formatCompactCurrency(metrics.total_revenue)}
          icon={TrendingUp}
          iconClassName="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
          trend={{ value: '+12.5%', positive: true, label: 'vs last month' }}
        />
        <DashboardMetricCard
          title="Total Expenses"
          value={formatCompactCurrency(metrics.total_expenses)}
          icon={TrendingDown}
          iconClassName="bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
          trend={{ value: '+3.2%', positive: false, label: 'vs last month' }}
        />
        <DashboardMetricCard
          title="Net Profit"
          value={formatCompactCurrency(metrics.net_profit)}
          icon={Scale}
          iconClassName="bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
          valueClassName={metrics.net_profit >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}
        />
        <DashboardMetricCard
          title="Cash & Bank"
          value={formatCompactCurrency(metrics.cash_balance)}
          icon={Wallet}
          iconClassName="bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400"
        />
      </div>

      {/* Secondary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <DashboardMetricCard
          title="Receivables"
          value={formatCompactCurrency(metrics.receivables)}
          icon={ReceiptText}
          iconClassName="bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
          small
        />
        <DashboardMetricCard
          title="Payables"
          value={formatCompactCurrency(metrics.payables)}
          icon={ReceiptText}
          iconClassName="bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400"
          small
        />
        <DashboardMetricCard
          title="Pending Approvals"
          value={String(metrics.pending_approvals)}
          icon={CheckSquare}
          iconClassName="bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400"
          valueClassName={metrics.pending_approvals > 0 ? 'text-yellow-600' : ''}
          href="/approvals"
          small
        />
        <DashboardMetricCard
          title="Bills Due"
          value={String(metrics.bills_due)}
          icon={AlertTriangle}
          iconClassName="bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
          valueClassName={metrics.bills_due > 0 ? 'text-red-600' : ''}
          href="/bills"
          small
        />
      </div>

      {/* Charts & Industry Summaries */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <RevenueExpenseChart companyId={partner?.company_id} />
        </div>
        <div className="space-y-3">
          <h3 className="font-semibold text-gray-900 dark:text-white text-sm">
            Industry Performance
          </h3>
          <IndustrySummaryCard
            industry="dairy"
            companyId={partner?.company_id}
          />
          <IndustrySummaryCard
            industry="poultry"
            companyId={partner?.company_id}
          />
          <IndustrySummaryCard
            industry="paper"
            companyId={partner?.company_id}
          />
        </div>
      </div>

      {/* Bottom widgets */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <RecentTransactionsTable companyId={partner?.company_id} />
        </div>
        <div className="space-y-4">
          <PendingApprovalsWidget companyId={partner?.company_id} />
          <CashBalanceWidget companyId={partner?.company_id} />
        </div>
      </div>
    </div>
  );
}
