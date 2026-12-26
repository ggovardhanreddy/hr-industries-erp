'use client';

import { shedLabel } from '@/lib/sheds';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import Link from 'next/link';
import {
  Milk, PlusCircle, AlertTriangle,
  ChevronRight, Baby,
} from 'lucide-react';
import { formatCurrency, formatDate, formatNumber } from '@/lib/utils';
import { AddCowModal } from './AddCowModal';
import { RecordMilkModal } from './RecordMilkModal';
import { AddCalfModal } from './AddCalfModal';

interface DairyDashboardProps {
  companyId?: string;
}

async function fetchDairyStats() {
  try {
    const [cowsData, milkData] = await Promise.all([
      api.get<any>('/api/v1/dairy/cows'),
      api.get<any>('/api/v1/dairy/milk/today'),
    ]);
    const cows = Array.isArray(cowsData) ? cowsData : (cowsData as any)?.data || [];
    const activeCows = cows.filter((c: any) => c.status === 'active').length;
    const milkToday = typeof milkData === 'number'
      ? milkData
      : (milkData as any)?.total ?? (milkData as any)?.total_qty ?? 0;
    return {
      totalCows: cows.length,
      activeCows,
      milkToday,
      healthAlerts: 0,
      pendingTasks: 0,
    };
  } catch {
    return { totalCows: 0, activeCows: 0, milkToday: 0, healthAlerts: 0, pendingTasks: 0 };
  }
}

async function fetchRecentCows() {
  try {
    const data = await api.get<any>('/api/v1/dairy/cows');
    const cows = Array.isArray(data) ? data : (data as any)?.data || [];
    return cows.slice(0, 10);
  } catch {
    return [];
  }
}

async function fetchRecentCalves() {
  try {
    const data = await api.get<any>('/api/v1/dairy/calves');
    const calves = Array.isArray(data) ? data : (data as any)?.data || [];
    return calves.slice(0, 6);
  } catch {
    return [];
  }
}

async function fetchTodayMilk() {
  try {
    const data = await api.get<any>('/api/v1/dairy/milk/today');
    if (Array.isArray(data)) return data;
    if ((data as any)?.records) return (data as any).records;
    return [];
  } catch {
    return [];
  }
}

const cowStatusConfig: Record<string, { label: string; className: string }> = {
  active:    { label: 'Active',    className: 'bg-green-100 text-green-800' },
  dry:       { label: 'Dry',       className: 'bg-yellow-100 text-yellow-800' },
  pregnant:  { label: 'Pregnant',  className: 'bg-blue-100 text-blue-800' },
  sold:      { label: 'Sold',      className: 'bg-gray-100 text-gray-500' },
  dead:      { label: 'Dead',      className: 'bg-red-100 text-red-700' },
};

function calcAge(dateStr?: string): string {
  if (!dateStr) return '—';
  const birth = new Date(dateStr);
  const now = new Date();
  const months = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth());
  if (months < 1) return 'Newborn';
  if (months < 24) return `${months} mo`;
  return `${Math.floor(months / 12)} yr`;
}

export function DairyDashboard({ companyId }: DairyDashboardProps) {
  const queryClient = useQueryClient();
  const [showAddCow, setShowAddCow] = useState(false);
  const [showAddCalf, setShowAddCalf] = useState(false);
  const [recordMilkCow, setRecordMilkCow] = useState<{ id: string; name: string } | null>(null);

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['dairy-stats', companyId],
    queryFn: () => fetchDairyStats(),
  });

  const { data: cows, isLoading: cowsLoading } = useQuery({
    queryKey: ['recent-cows', companyId],
    queryFn: () => fetchRecentCows(),
  });

  const { data: milkRecords, isLoading: milkLoading } = useQuery({
    queryKey: ['today-milk', companyId],
    queryFn: () => fetchTodayMilk(),
  });

  const { data: recentCalves, isLoading: calvesLoading } = useQuery({
    queryKey: ['recent-calves', companyId],
    queryFn: () => fetchRecentCalves(),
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
          <button
            onClick={() => setShowAddCow(true)}
            className="flex items-center gap-1.5 px-3 py-2 bg-[#176B4A] hover:bg-green-700 text-white rounded-lg text-sm font-medium transition-colors"
          >
            <PlusCircle className="w-4 h-4" />
            Add Cow
          </button>
          <button
            onClick={() => setShowAddCalf(true)}
            className="flex items-center gap-1.5 px-3 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-sm font-medium transition-colors"
          >
            <Baby className="w-4 h-4" />
            Add Calf
          </button>
          <Link
            href="/dairy/milk"
            className="flex items-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors"
          >
            <Milk className="w-4 h-4" />
            Record Milk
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
          { href: '/health', label: 'Health Records', icon: '💉', desc: 'Veterinary' },
          { href: '/feed', label: 'Feed & Grass', icon: '🌾', desc: 'Inventory' },
          { href: '/closing', label: 'Daily Closing', icon: '📋', desc: 'End-of-day update' },
          { href: '/breeding', label: 'Breeding', icon: '🐃', desc: 'Calving records' },
          { href: '/bills', label: 'Bills & Invoices', icon: '🧾', desc: 'Who paid / whom we paid' },
          { href: '/dung', label: 'Dung & Manure', icon: '♻️', desc: 'Collected, sold, remaining' },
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
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowAddCow(true)}
                className="flex items-center gap-1 px-2 py-1 text-xs font-medium text-white bg-[#176B4A] hover:bg-green-700 rounded-md transition-colors"
              >
                <PlusCircle className="w-3 h-3" />
                Add Cow
              </button>
              <Link href="/dairy/cows" className="text-xs text-amber-600 hover:underline flex items-center gap-1">
                View all <ChevronRight className="w-3 h-3" />
              </Link>
            </div>
          </div>
          {cowsLoading ? (
            <div className="p-4 space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="animate-pulse h-10 bg-gray-100 dark:bg-gray-800 rounded" />
              ))}
            </div>
          ) : cows && cows.length > 0 ? (
            <div className="divide-y divide-gray-50 dark:divide-gray-800">
              {cows.map((cow: any) => {
                const statusCfg = cowStatusConfig[cow.status] || cowStatusConfig.active;
                const cowDisplayName = cow.name || cow.cow_id || cow.id;
                return (
                  <div
                    key={cow.id}
                    className="flex items-center justify-between px-4 py-3 hover:bg-amber-50 dark:hover:bg-amber-900/10 transition-colors"
                  >
                    <Link
                      href={`/dairy/cows/${cow.id}`}
                      className="flex items-center gap-3 flex-1 min-w-0"
                    >
                      <div className="w-8 h-8 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center text-sm font-bold text-amber-700 dark:text-amber-400 flex-shrink-0">
                        {(cow.cow_id || cow.id).slice(-2)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                          {cowDisplayName}
                        </p>
                        <p className="text-xs text-gray-400 truncate">
                          {cow.breed} · {shedLabel(cow.shed)} · Lactation {cow.lactation_no}
                        </p>
                      </div>
                    </Link>
                    <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                      <button
                        onClick={() => setRecordMilkCow({ id: cow.id, name: cowDisplayName })}
                        className="flex items-center gap-1 px-2 py-1 text-xs font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20 hover:bg-blue-100 dark:hover:bg-blue-900/40 rounded-md transition-colors"
                      >
                        <Milk className="w-3 h-3" />
                        Milk
                      </button>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusCfg.className}`}>
                        {statusCfg.label}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-8 text-center">
              <p className="text-sm text-gray-400 mb-2">No cows registered yet</p>
              <button
                onClick={() => setShowAddCow(true)}
                className="text-xs text-amber-600 hover:underline"
              >
                Register your first cow
              </button>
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
                          {formatNumber((record.morning_qty || 0) + (record.evening_qty || 0), 1)} L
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
              <Link href="/dairy/milk" className="text-xs text-blue-600 hover:underline">
                Record milk collection
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      {showAddCow && (
        <AddCowModal onClose={() => setShowAddCow(false)} />
      )}
      {recordMilkCow && (
        <RecordMilkModal
          cowId={recordMilkCow.id}
          cowName={recordMilkCow.name}
          onClose={() => setRecordMilkCow(null)}
        />
      )}
    </div>
  );
}
