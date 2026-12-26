export const runtime = 'edge';

import { serverApi, getServerUser, isMissing, ApiError } from '@/lib/api/server';
import { LoadFailure } from '@/components/shared/LoadFailure';
import { redirect, notFound } from 'next/navigation';
import type { Metadata } from 'next';
import Link from 'next/link';
import { formatDate, formatDateTime, cn } from '@/lib/utils';
import { ChevronLeft, Bird, Calendar, Hash, MapPin, Tag } from 'lucide-react';

export const metadata: Metadata = { title: 'Batch Details – Poultry' };

interface PageProps {
  params: Promise<{ id: string }>;
}

const birdTypeBadge: Record<string, string> = {
  broiler: 'bg-purple-100 text-purple-800',
  layer: 'bg-green-100 text-green-800',
  breeder: 'bg-amber-100 text-amber-800',
};

const statusBadge: Record<string, string> = {
  active: 'bg-green-100 text-green-800',
  closed: 'bg-gray-100 text-gray-600',
  sold: 'bg-blue-100 text-blue-800',
  completed: 'bg-teal-100 text-teal-800',
};

export default async function BatchDetailPage({ params }: PageProps) {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');

  const { id } = await params;

  let batch: any, eggsData: any, birdsData: any, feedData: any;

  try {
    [batch, eggsData, birdsData, feedData] = await Promise.all([
      serverApi<any>(`/api/v1/poultry/batches/${id}`),
      serverApi<any>(`/api/v1/poultry/batches/${id}/eggs`),
      serverApi<any>(`/api/v1/poultry/batches/${id}/birds`),
      serverApi<any>(`/api/v1/poultry/batches/${id}/feed`),
    ]);
  } catch (err: any) {
    if (isMissing(err)) notFound();
    return <LoadFailure what="batch" reason={err instanceof ApiError ? `${err.status} ${err.message}` : String(err?.message ?? err)} backHref="/poultry" backLabel="Back to Poultry" />;
  }

  const batchInfo = batch?.data ?? batch ?? {};
  const eggs: any[] = eggsData?.data ?? [];
  const birds: any[] = birdsData?.data ?? [];
  const feed: any[] = feedData?.data ?? [];

  const totalEggs = eggs.reduce((sum, r) => sum + (r.morning_count ?? 0) + (r.evening_count ?? 0), 0);
  const totalMortality = birds.reduce((sum, r) => sum + (r.mortality ?? 0), 0);
  const totalFeedKg = feed.reduce((sum, r) => sum + (r.quantity_kg ?? 0), 0);

  return (
    <div className="p-6 space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
        <Link href="/poultry" className="hover:text-[#142B45] dark:hover:text-blue-300 transition-colors">Poultry</Link>
        <span>/</span>
        <span className="text-gray-900 dark:text-white font-medium">{batchInfo.batch_name ?? id}</span>
      </div>

      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/poultry"
            className="p-2 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
          >
            <ChevronLeft className="w-4 h-4 text-gray-600 dark:text-gray-300" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <Bird className="w-5 h-5 text-purple-500" />
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">{batchInfo.batch_name}</h1>
              {batchInfo.status && (
                <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium capitalize', statusBadge[batchInfo.status] ?? 'bg-gray-100 text-gray-600')}>
                  {batchInfo.status}
                </span>
              )}
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
              Batch ID: <span className="font-mono">{batchInfo.batch_id}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-purple-100 dark:border-purple-900/30 p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Initial Quantity</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">{(batchInfo.initial_quantity ?? 0).toLocaleString()}</p>
          <p className="text-xs text-gray-400 mt-1">birds</p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-green-100 dark:border-green-900/30 p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Total Eggs</p>
          <p className="text-2xl font-bold text-green-700 dark:text-green-400 mt-1">{totalEggs.toLocaleString()}</p>
          <p className="text-xs text-gray-400 mt-1">collected</p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-red-100 dark:border-red-900/30 p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Total Mortality</p>
          <p className="text-2xl font-bold text-red-600 dark:text-red-400 mt-1">{totalMortality.toLocaleString()}</p>
          <p className="text-xs text-gray-400 mt-1">birds</p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-amber-100 dark:border-amber-900/30 p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Feed Consumed</p>
          <p className="text-2xl font-bold text-amber-700 dark:text-amber-400 mt-1">{totalFeedKg.toLocaleString()}</p>
          <p className="text-xs text-gray-400 mt-1">kg total</p>
        </div>
      </div>

      {/* Batch Details */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
        <h2 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Batch Information</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-y-4 gap-x-6 text-sm">
          <div className="flex items-start gap-2">
            <Tag className="w-4 h-4 text-gray-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400">Bird Type</p>
              <p className="font-medium text-gray-900 dark:text-white mt-0.5">
                {batchInfo.bird_type ? (
                  <span className={cn('text-xs px-2 py-0.5 rounded-full capitalize', birdTypeBadge[batchInfo.bird_type] ?? 'bg-gray-100 text-gray-600')}>
                    {batchInfo.bird_type}
                  </span>
                ) : '—'}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <Bird className="w-4 h-4 text-gray-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400">Breed</p>
              <p className="font-medium text-gray-900 dark:text-white mt-0.5">{batchInfo.breed ?? '—'}</p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <Calendar className="w-4 h-4 text-gray-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400">Arrival Date</p>
              <p className="font-medium text-gray-900 dark:text-white mt-0.5">{batchInfo.arrival_date ? formatDate(batchInfo.arrival_date) : '—'}</p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <MapPin className="w-4 h-4 text-gray-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400">House / Location</p>
              <p className="font-medium text-gray-900 dark:text-white mt-0.5">{batchInfo.house_location ?? '—'}</p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <Hash className="w-4 h-4 text-gray-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400">Purchase Rate</p>
              <p className="font-medium text-gray-900 dark:text-white mt-0.5">
                {batchInfo.purchase_rate ? `₹${Number(batchInfo.purchase_rate).toLocaleString('en-IN')} / bird` : '—'}
              </p>
            </div>
          </div>
        </div>
        {batchInfo.notes && (
          <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-800">
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Notes</p>
            <p className="text-sm text-gray-700 dark:text-gray-300">{batchInfo.notes}</p>
          </div>
        )}
      </div>

      {/* Eggs Table */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
        <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
          <h2 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            🥚 Egg Collection Records
            <span className="text-xs font-normal text-gray-400">({eggs.length})</span>
          </h2>
        </div>
        {eggs.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-100 dark:border-gray-700">
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Date</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Morning</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Evening</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Total</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Damaged</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Rejected</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Dispatched</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                {eggs.map((r: any) => (
                  <tr key={r.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-colors">
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{r.collection_date ? formatDate(r.collection_date) : '—'}</td>
                    <td className="px-4 py-3 text-right font-mono text-gray-700 dark:text-gray-300">{(r.morning_count ?? 0).toLocaleString()}</td>
                    <td className="px-4 py-3 text-right font-mono text-gray-700 dark:text-gray-300">{(r.evening_count ?? 0).toLocaleString()}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-gray-900 dark:text-white">
                      {((r.morning_count ?? 0) + (r.evening_count ?? 0)).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-red-600 dark:text-red-400">{(r.damaged_eggs ?? 0).toLocaleString()}</td>
                    <td className="px-4 py-3 text-right font-mono text-orange-600 dark:text-orange-400">{(r.rejected_eggs ?? 0).toLocaleString()}</td>
                    <td className="px-4 py-3 text-right font-mono text-green-700 dark:text-green-400">{(r.dispatched_eggs ?? 0).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-8 text-center text-sm text-gray-500 dark:text-gray-400">No egg records yet</div>
        )}
      </div>

      {/* Birds Table */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
        <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
          <h2 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            🐦 Bird Count Records
            <span className="text-xs font-normal text-gray-400">({birds.length})</span>
          </h2>
        </div>
        {birds.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-100 dark:border-gray-700">
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Date</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Opening</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Received</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Mortality</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Sold</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                {birds.map((r: any) => (
                  <tr key={r.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-colors">
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{r.record_date ? formatDate(r.record_date) : '—'}</td>
                    <td className="px-4 py-3 text-right font-mono text-gray-700 dark:text-gray-300">{(r.opening_count ?? 0).toLocaleString()}</td>
                    <td className="px-4 py-3 text-right font-mono text-blue-600 dark:text-blue-400">{(r.birds_received ?? 0).toLocaleString()}</td>
                    <td className="px-4 py-3 text-right font-mono text-red-600 dark:text-red-400">{(r.mortality ?? 0).toLocaleString()}</td>
                    <td className="px-4 py-3 text-right font-mono text-green-700 dark:text-green-400">{(r.birds_sold ?? 0).toLocaleString()}</td>
                    <td className="px-4 py-3 text-xs text-gray-500 dark:text-gray-400">{r.mortality_reason ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-8 text-center text-sm text-gray-500 dark:text-gray-400">No bird count records yet</div>
        )}
      </div>

      {/* Feed Table */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
        <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
          <h2 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            🌾 Feed Records
            <span className="text-xs font-normal text-gray-400">({feed.length})</span>
          </h2>
        </div>
        {feed.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-100 dark:border-gray-700">
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Date</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Feed Type</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Qty (kg)</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Unit Cost</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Total Cost</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                {feed.map((r: any) => (
                  <tr key={r.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-colors">
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{r.feed_date ? formatDate(r.feed_date) : '—'}</td>
                    <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{r.feed_type ?? '—'}</td>
                    <td className="px-4 py-3 text-right font-mono text-gray-900 dark:text-white">{(r.quantity_kg ?? 0).toLocaleString()}</td>
                    <td className="px-4 py-3 text-right font-mono text-gray-600 dark:text-gray-300">
                      {r.unit_cost ? `₹${Number(r.unit_cost).toLocaleString('en-IN')}` : '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-gray-900 dark:text-white">
                      {r.unit_cost && r.quantity_kg
                        ? `₹${(Number(r.unit_cost) * Number(r.quantity_kg)).toLocaleString('en-IN')}`
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500 dark:text-gray-400">{r.notes ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-8 text-center text-sm text-gray-500 dark:text-gray-400">No feed records yet</div>
        )}
      </div>
    </div>
  );
}
