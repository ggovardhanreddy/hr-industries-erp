'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import Link from 'next/link';
import { PlusCircle, ChevronRight, Bird } from 'lucide-react';
import { formatDate, cn } from '@/lib/utils';
import { AddBatchModal } from './AddBatchModal';
import { RecordEggsModal } from './RecordEggsModal';
import { RecordMortalityModal } from './RecordMortalityModal';

const birdTypeBadge: Record<string, string> = {
  broiler: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
  layer:   'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
  breeder: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
};

const batchStatusBadge: Record<string, string> = {
  active:    'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
  closed:    'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400',
  sold:      'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  completed: 'bg-teal-100 text-teal-800 dark:bg-teal-900/30 dark:text-teal-300',
};

type EggsTarget = { batchId: string; batchName: string } | null;
type MortalityTarget = { batchId: string; batchName: string } | null;

export function PoultryDashboard() {
  const [showAddBatch, setShowAddBatch] = useState(false);
  const [eggsTarget, setEggsTarget] = useState<EggsTarget>(null);
  const [mortalityTarget, setMortalityTarget] = useState<MortalityTarget>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['poultry-batches'],
    queryFn: () => api.get<any>('/api/v1/poultry/batches'),
  });

  const batches: any[] = Array.isArray(data) ? data : (data as any)?.data || [];
  const totalBatches = batches.length;
  const activeBatches = batches.filter(b => b.status === 'active').length;
  const totalBirds = batches
    .filter(b => b.status === 'active')
    .reduce((sum, b) => sum + (b.initial_quantity ?? 0), 0);

  return (
    <div className="p-6 space-y-6">
      {/* Modals */}
      {showAddBatch && <AddBatchModal onClose={() => setShowAddBatch(false)} />}
      {eggsTarget && (
        <RecordEggsModal
          batchId={eggsTarget.batchId}
          batchName={eggsTarget.batchName}
          onClose={() => setEggsTarget(null)}
        />
      )}
      {mortalityTarget && (
        <RecordMortalityModal
          batchId={mortalityTarget.batchId}
          batchName={mortalityTarget.batchName}
          onClose={() => setMortalityTarget(null)}
        />
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-2xl">🐔</span>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Poultry Farm</h1>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Batch management, egg production and poultry operations
          </p>
        </div>
        <button
          onClick={() => setShowAddBatch(true)}
          className="flex items-center gap-1.5 px-4 py-2 bg-[#142B45] hover:bg-[#1a3658] text-white rounded-lg text-sm font-medium transition-colors"
        >
          <PlusCircle className="w-4 h-4" />
          New Batch
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-purple-100 dark:border-purple-900/30 p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Total Batches</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">
            {isLoading ? '—' : totalBatches}
          </p>
          <p className="text-xs text-gray-400 mt-1">All time</p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-green-100 dark:border-green-900/30 p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Active Batches</p>
          <p className="text-2xl font-bold text-green-700 dark:text-green-400 mt-1">
            {isLoading ? '—' : activeBatches}
          </p>
          <p className="text-xs text-gray-400 mt-1">Currently running</p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-amber-100 dark:border-amber-900/30 p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Total Birds (Active)</p>
          <p className="text-2xl font-bold text-amber-700 dark:text-amber-400 mt-1">
            {isLoading ? '—' : totalBirds.toLocaleString()}
          </p>
          <p className="text-xs text-gray-400 mt-1">Birds in active batches</p>
        </div>
      </div>

      {/* Quick Nav */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { href: '/poultry/batches', label: 'Batch Register', icon: '🐔', desc: 'All batches' },
          { href: '/poultry/eggs', label: 'Egg Collection', icon: '🥚', desc: 'Daily records' },
          { href: '/poultry/birds', label: 'Bird Count', icon: '🐦', desc: 'Mortality & count' },
          { href: '/poultry/expenses', label: 'Poultry Expenses', icon: '💰', desc: 'Costs & feed' },
        ].map(item => (
          <Link
            key={item.href}
            href={item.href}
            className="flex items-center gap-3 p-3 bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 hover:border-purple-200 dark:hover:border-purple-800 hover:shadow-sm transition-all"
          >
            <span className="text-2xl">{item.icon}</span>
            <div>
              <p className="text-sm font-medium text-gray-900 dark:text-white">{item.label}</p>
              <p className="text-xs text-gray-400">{item.desc}</p>
            </div>
          </Link>
        ))}
      </div>

      {/* Batch List */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
        <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2">
            <Bird className="w-4 h-4 text-purple-500" />
            <h3 className="font-semibold text-gray-900 dark:text-white text-sm">Batch List</h3>
          </div>
          <Link href="/poultry/batches" className="text-xs text-purple-600 hover:underline flex items-center gap-1">
            View all <ChevronRight className="w-3 h-3" />
          </Link>
        </div>

        {isLoading ? (
          <div className="p-4 space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="animate-pulse h-10 bg-gray-100 dark:bg-gray-800 rounded" />
            ))}
          </div>
        ) : batches.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-100 dark:border-gray-700">
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Batch Name</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Bird Type</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Arrival Date</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Quantity</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Location</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Status</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                {batches.map((batch: any) => (
                  <tr key={batch.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-colors">
                    <td className="px-4 py-3">
                      <Link
                        href={`/poultry/batches/${batch.id}`}
                        className="font-medium text-[#142B45] dark:text-blue-300 hover:underline"
                      >
                        {batch.batch_name}
                      </Link>
                      <p className="text-xs text-gray-400">{batch.batch_id}</p>
                    </td>
                    <td className="px-4 py-3">
                      {batch.bird_type ? (
                        <span className={cn(
                          'text-xs px-2 py-0.5 rounded-full font-medium capitalize',
                          birdTypeBadge[batch.bird_type] ?? 'bg-gray-100 text-gray-600'
                        )}>
                          {batch.bird_type}
                        </span>
                      ) : <span className="text-gray-400 text-xs">—</span>}
                    </td>
                    <td className="px-4 py-3 text-gray-500 dark:text-gray-400 whitespace-nowrap">
                      {batch.arrival_date ? formatDate(batch.arrival_date) : '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-gray-900 dark:text-white">
                      {(batch.initial_quantity ?? 0).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-gray-500 dark:text-gray-400">
                      {batch.house_location ?? '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn(
                        'text-xs px-2 py-0.5 rounded-full font-medium capitalize',
                        batchStatusBadge[batch.status] ?? 'bg-gray-100 text-gray-600'
                      )}>
                        {batch.status ?? 'unknown'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setEggsTarget({ batchId: batch.id, batchName: batch.batch_name })}
                          className="px-2.5 py-1 text-xs font-medium rounded-md bg-green-100 text-green-700 hover:bg-green-200 dark:bg-green-900/30 dark:text-green-400 dark:hover:bg-green-900/50 transition-colors whitespace-nowrap"
                        >
                          🥚 Eggs
                        </button>
                        <button
                          onClick={() => setMortalityTarget({ batchId: batch.id, batchName: batch.batch_name })}
                          className="px-2.5 py-1 text-xs font-medium rounded-md bg-orange-100 text-orange-700 hover:bg-orange-200 dark:bg-orange-900/30 dark:text-orange-400 dark:hover:bg-orange-900/50 transition-colors whitespace-nowrap"
                        >
                          📋 Count
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center">
            <span className="text-5xl mb-3 block">🐔</span>
            <p className="text-sm text-gray-500 dark:text-gray-400">No batches registered yet</p>
            <button onClick={() => setShowAddBatch(true)} className="text-xs text-purple-600 hover:underline mt-2 inline-block">
              Create your first batch
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
