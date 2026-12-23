'use client';

import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';
import Link from 'next/link';
import {
  Milk, Heart, Wheat, Activity, PlusCircle, AlertTriangle,
  TrendingUp, ChevronRight, Stethoscope, Calendar,
} from 'lucide-react';
import { formatCurrency, formatDate, formatNumber } from '@/lib/utils';
import { DashboardMetricCard } from '@/components/dashboard/DashboardMetricCard';

interface DairyDashboardProps {
  companyId?: string;
}

async function fetchDairyStats(companyId: string) {
  const supabase = createClient();
  const today = new Date().toISOString().split('T')[0];

  const [
    cowsRes,
    milkTodayRes,
    healthAlertsRes,
    tasksPendingRes,
  ] = await Promise.all([
    supabase.from('cows').select('id, status').eq('company_id', companyId).is('deleted_at', null),
    supabase.from('milk_records').select('morning_qty, evening_qty').eq('company_id', companyId).eq('collection_date', today),
    supabase.from('cow_health_records').select('id').eq('company_id', companyId).gte('next_visit_date', today).lte('next_visit_date', today),
    supabase.from('tasks').select('id').eq('company_id', companyId).eq('industry', 'dairy').eq('status', 'pending'),
  ]);

  const cows = cowsRes.data || [];
  const activeCows = cows.filter(c => c.status === 'active').length;
  const milkToday = (milkTodayRes.data || []).reduce(
    (sum, r) => sum + r.morning_qty + r.evening_qty, 0
  );

  return {
    totalCows: cows.length,
    activeCows,
    milkToday,
    healthAlerts: healthAlertsRes.data?.length ?? 0,
    pendingTasks: tasksPendingRes.data?.length ?? 0,
  };
}

async function fetchRecentCows(companyId: string) {
  const supabase = createClient();
  const { data } = await supabase
    .from('cows')
    .select('id, cow_id, name, breed, status, shed, lactation_no')
    .eq('company_id', companyId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(10);
  return data || [];
}

async function fetchTodayMilk(companyId: string) {
  const supabase = createClient();
  const today = new Date().toISOString().split('T')[0];
  const { data } = await supabase
    .from('milk_records')
    .select('*, cows(cow_id, name)')
    .eq('company_id', companyId)
    .eq('collection_date', today)
    .order('created_at', { ascending: false })
    .limit(10);
  return data || [];
}

const cowStatusConfig: Record<string, { label: string; className: string }> = {
  active:    { label: 'Active',    className: 'bg-green-100 text-green-800' },
  dry:       { label: 'Dry',       className: 'bg-yellow-100 text-yellow-800' },
  pregnant:  { label: 'Pregnant',  className: 'bg-blue-100 text-blue-800' },
  sold:      { label: 'Sold',      className: 'bg-gray-100 text-gray-500' },
  dead:      { label: 'Dead',      className: 'bg-red-100 text-red-700' },
};

export function DairyDashboard({ companyId }: DairyDashboardProps) {
  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['dairy-stats', companyId],
    queryFn: () => fetchDairyStats(companyId!),
    enabled: !!companyId,
  });

  const { data: cows, isLoading: cowsLoading } = useQuery({
    queryKey: ['recent-cows', companyId],
    queryFn: () => fetchRecentCows(companyId!),
    enabled: !!companyId,
  });

  const { data: milkRecords, isLoading: milkLoading } = useQuery({
    queryKey: ['today-milk', companyId],
    queryFn: () => fetchTodayMilk(companyId!),
    enabled: !!companyId,
  });

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-2xl">🐄</span>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              Dairy – HR Farms
            </h1>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Cow management, milk production and dairy operations
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/dairy/milk/new"
            className="flex items-center gap-1.5 px-3 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-sm font-medium transition-colors"
          >
            <Milk className="w-4 h-4" />
            Record Milk
          </Link>
          <Link
            href="/dairy/cows/new"
            className="flex items-center gap-1.5 px-3 py-2 bg-brand-navy-900 hover:bg-brand-navy-800 text-white rounded-lg text-sm font-medium transition-colors"
          >
            <PlusCircle className="w-4 h-4" />
            Add Cow
          </Link>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-amber-100 dark:border-amber-900/30 p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Active Cows</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">
            {statsLoading ? '—' : stats?.activeCows ?? 0}
          </p>
          <p className="text-xs text-gray-400 mt-1">of {stats?.totalCows ?? 0} total</p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-blue-100 dark:border-blue-900/30 p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Today's Milk</p>
          <p className="text-2xl font-bold text-blue-700 dark:text-blue-400 mt-1">
            {statsLoading ? '—' : formatNumber(stats?.milkToday ?? 0, 1)} L
          </p>
          <p className="text-xs text-gray-400 mt-1">Total collected</p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-red-100 dark:border-red-900/30 p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Health Alerts</p>
          <p className={`text-2xl font-bold mt-1 ${stats?.healthAlerts ? 'text-red-600 dark:text-red-400' : 'text-gray-900 dark:text-white'}`}>
            {statsLoading ? '—' : stats?.healthAlerts ?? 0}
          </p>
          <p className="text-xs text-gray-400 mt-1">Follow-ups due today</p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-yellow-100 dark:border-yellow-900/30 p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Pending Tasks</p>
          <p className={`text-2xl font-bold mt-1 ${stats?.pendingTasks ? 'text-yellow-600 dark:text-yellow-400' : 'text-gray-900 dark:text-white'}`}>
            {statsLoading ? '—' : stats?.pendingTasks ?? 0}
          </p>
          <p className="text-xs text-gray-400 mt-1">Today's activities</p>
        </div>
      </div>

      {/* Quick Navigation */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { href: '/dairy/cows', label: 'Cow Register', icon: '🐄', desc: 'All cows' },
          { href: '/dairy/milk', label: 'Milk Collection', icon: '🥛', desc: 'Daily records' },
          { href: '/dairy/health', label: 'Health Records', icon: '💉', desc: 'Veterinary' },
          { href: '/dairy/feed', label: 'Feed & Grass', icon: '🌾', desc: 'Inventory' },
          { href: '/dairy/activities', label: 'Daily Operations', icon: '📋', desc: 'Shed activities' },
          { href: '/dairy/breeding', label: 'Breeding', icon: '🐃', desc: 'Calving records' },
          { href: '/dairy/expenses', label: 'Dairy Expenses', icon: '💰', desc: 'Costs' },
          { href: '/dairy/income', label: 'Dairy Income', icon: '📈', desc: 'Revenue' },
        ].map(item => (
          <Link
            key={item.href}
            href={item.href}
            className="flex items-center gap-3 p-3 bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 hover:border-amber-200 dark:hover:border-amber-800 hover:shadow-sm transition-all"
          >
            <span className="text-2xl">{item.icon}</span>
            <div>
              <p className="text-sm font-medium text-gray-900 dark:text-white">{item.label}</p>
              <p className="text-xs text-gray-400">{item.desc}</p>
            </div>
          </Link>
        ))}
      </div>

      {/* Main content area */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Cow List */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
          <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
            <h3 className="font-semibold text-gray-900 dark:text-white text-sm">
              Cows – Recent
            </h3>
            <Link href="/dairy/cows" className="text-xs text-amber-600 hover:underline flex items-center gap-1">
              View all <ChevronRight className="w-3 h-3" />
            </Link>
          </div>
          {cowsLoading ? (
            <div className="p-4 space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="animate-pulse h-10 bg-gray-100 dark:bg-gray-800 rounded" />
              ))}
            </div>
          ) : cows && cows.length > 0 ? (
            <div className="divide-y divide-gray-50 dark:divide-gray-800">
              {cows.map(cow => {
                const statusCfg = cowStatusConfig[cow.status] || cowStatusConfig.active;
                return (
                  <Link
                    key={cow.id}
                    href={`/dairy/cows/${cow.id}`}
                    className="flex items-center justify-between px-4 py-3 hover:bg-amber-50 dark:hover:bg-amber-900/10 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center text-sm font-bold text-amber-700 dark:text-amber-400">
                        {cow.cow_id.slice(-2)}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900 dark:text-white">
                          {cow.name || cow.cow_id}
                        </p>
                        <p className="text-xs text-gray-400">
                          {cow.breed} · {cow.shed} · Lactation {cow.lactation_no}
                        </p>
                      </div>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusCfg.className}`}>
                      {statusCfg.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="p-8 text-center">
              <p className="text-sm text-gray-400 mb-2">No cows registered yet</p>
              <Link href="/dairy/cows/new" className="text-xs text-amber-600 hover:underline">
                Register your first cow
              </Link>
            </div>
          )}
        </div>

        {/* Today's Milk */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
          <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
            <div className="flex items-center gap-2">
              <Milk className="w-4 h-4 text-blue-500" />
              <h3 className="font-semibold text-gray-900 dark:text-white text-sm">
                Today's Milk Collection
              </h3>
            </div>
            <Link href="/dairy/milk" className="text-xs text-blue-600 hover:underline flex items-center gap-1">
              View all <ChevronRight className="w-3 h-3" />
            </Link>
          </div>
          {milkLoading ? (
            <div className="p-4 space-y-3">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="animate-pulse h-10 bg-gray-100 dark:bg-gray-800 rounded" />
              ))}
            </div>
          ) : milkRecords && milkRecords.length > 0 ? (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-gray-50 dark:border-gray-800">
                      <th className="text-left text-gray-400 px-4 py-2">Cow</th>
                      <th className="text-right text-gray-400 px-3 py-2">Morning</th>
                      <th className="text-right text-gray-400 px-3 py-2">Evening</th>
                      <th className="text-right text-gray-400 px-4 py-2">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {milkRecords.map((record: any) => (
                      <tr key={record.id} className="border-b border-gray-50 dark:border-gray-800">
                        <td className="px-4 py-2">
                          <Link
                            href={`/dairy/cows/${record.cow_id}`}
                            className="font-medium text-gray-900 dark:text-white hover:text-amber-600"
                          >
                            {record.cows?.name || record.cows?.cow_id || record.cow_id}
                          </Link>
                        </td>
                        <td className="px-3 py-2 text-right text-blue-600 font-mono">
                          {formatNumber(record.morning_qty, 1)} L
                        </td>
                        <td className="px-3 py-2 text-right text-purple-600 font-mono">
                          {formatNumber(record.evening_qty, 1)} L
                        </td>
                        <td className="px-4 py-2 text-right font-mono font-semibold text-gray-900 dark:text-white">
                          {formatNumber(record.morning_qty + record.evening_qty, 1)} L
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-blue-50 dark:bg-blue-900/20">
                      <td className="px-4 py-2 font-semibold text-sm text-gray-700 dark:text-gray-300">Total</td>
                      <td className="px-3 py-2" />
                      <td className="px-3 py-2" />
                      <td className="px-4 py-2 text-right font-mono font-bold text-blue-700 dark:text-blue-400 text-sm">
                        {formatNumber(stats?.milkToday ?? 0, 1)} L
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </>
          ) : (
            <div className="p-8 text-center">
              <Milk className="w-8 h-8 text-gray-200 dark:text-gray-700 mx-auto mb-2" />
              <p className="text-sm text-gray-400 mb-2">No milk recorded today</p>
              <Link href="/dairy/milk/new" className="text-xs text-blue-600 hover:underline">
                Record milk collection
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
