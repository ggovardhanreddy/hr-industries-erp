'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { Wheat, PlusCircle, AlertTriangle, ShoppingCart, Truck } from 'lucide-react';
import { AddFeedItemModal } from './AddFeedItemModal';
import { RecordPurchaseModal } from './RecordPurchaseModal';
import { DistributeFeedModal } from './DistributeFeedModal';

const fmt = (n: number) => new Intl.NumberFormat('en-IN').format(n);
const fmtCur = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(n);

const CAT_COLORS: Record<string, string> = {
  hay:        'bg-yellow-100 text-yellow-800',
  silage:     'bg-green-100 text-green-700',
  concentrate:'bg-blue-100 text-blue-700',
  grain:      'bg-orange-100 text-orange-800',
  mineral:    'bg-purple-100 text-purple-700',
  roughage:   'bg-amber-100 text-amber-800',
  other:      'bg-gray-100 text-gray-600',
};

function catBadge(cat: string) {
  const cls = CAT_COLORS[cat?.toLowerCase()] ?? CAT_COLORS.other;
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${cls}`}>{cat || 'Other'}</span>;
}

type Tab = 'stock' | 'purchases' | 'distribution';

interface Props {
  initialSummary?: any;
  initialItems?: any[];
}

export function FeedView({ initialSummary, initialItems }: Props) {
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('stock');
  const [showAddFeed, setShowAddFeed] = useState(false);
  const [showPurchase, setShowPurchase] = useState(false);
  const [showDistribute, setShowDistribute] = useState(false);

  const { data: summary } = useQuery({
    queryKey: ['feed-summary'],
    queryFn: () => api.get<any>('/api/v1/feed/summary'),
    initialData: initialSummary,
  });

  const { data: itemsData, isLoading: itemsLoading } = useQuery({
    queryKey: ['feed-items'],
    queryFn: () => api.get<any>('/api/v1/feed/items'),
    initialData: initialItems,
  });

  const { data: txData, isLoading: txLoading } = useQuery({
    queryKey: ['feed-transactions'],
    queryFn: () => api.get<any>('/api/v1/feed/transactions'),
    enabled: tab === 'purchases',
  });

  const { data: distData, isLoading: distLoading } = useQuery({
    queryKey: ['feed-distribution'],
    queryFn: () => api.get<any>('/api/v1/feed/distribution'),
    enabled: tab === 'distribution',
  });

  const items: any[] = Array.isArray(itemsData) ? itemsData : (itemsData as any)?.data ?? [];
  const transactions: any[] = Array.isArray(txData) ? txData : (txData as any)?.data ?? [];
  const distributions: any[] = Array.isArray(distData) ? distData : (distData as any)?.data ?? [];
  const purchases = transactions.filter(t => t.transaction_type === 'purchase');

  const tabs = [
    { id: 'stock' as Tab, label: 'Stock' },
    { id: 'purchases' as Tab, label: 'Purchases' },
    { id: 'distribution' as Tab, label: 'Distribution' },
  ];

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Wheat className="w-6 h-6 text-[#C5A45A]" />
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Feed Management</h1>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400">Track feed stock, purchases, and distribution</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowDistribute(true)}
            className="flex items-center gap-1.5 px-3 py-2 border border-[#C5A45A] text-[#C5A45A] rounded-lg text-sm font-medium hover:bg-yellow-50 transition-colors"
          >
            <Truck className="w-4 h-4" />
            Distribute
          </button>
          <button
            onClick={() => setShowPurchase(true)}
            className="flex items-center gap-1.5 px-3 py-2 border border-[#176B4A] text-[#176B4A] rounded-lg text-sm font-medium hover:bg-green-50 transition-colors"
          >
            <ShoppingCart className="w-4 h-4" />
            Record Purchase
          </button>
          <button
            onClick={() => setShowAddFeed(true)}
            className="flex items-center gap-1.5 px-3 py-2 bg-[#176B4A] hover:bg-green-700 text-white rounded-lg text-sm font-medium transition-colors"
          >
            <PlusCircle className="w-4 h-4" />
            Add Feed Item
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Total Items</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">{fmt(summary?.total_items ?? items.length)}</p>
          <p className="text-xs text-gray-400 mt-1">Feed types registered</p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-amber-100 dark:border-amber-900/30 p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Low Stock</p>
          <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">{fmt(summary?.low_stock ?? 0)}</p>
          <p className="text-xs text-gray-400 mt-1">Need restocking</p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-blue-100 dark:border-blue-900/30 p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Today Distributed</p>
          <p className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1">{fmt(summary?.today_distributed_kg ?? 0)} kg</p>
          <p className="text-xs text-gray-400 mt-1">Today's total</p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-green-100 dark:border-green-900/30 p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Monthly Cost</p>
          <p className="text-2xl font-bold text-green-600 dark:text-green-400 mt-1">{fmtCur(summary?.monthly_cost ?? 0)}</p>
          <p className="text-xs text-gray-400 mt-1">This month</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
        <div className="flex border-b border-gray-100 dark:border-gray-800">
          {tabs.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-5 py-3 text-sm font-medium transition-colors border-b-2 ${
                tab === t.id
                  ? 'border-[#C5A45A] text-[#C5A45A]'
                  : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* STOCK TAB */}
        {tab === 'stock' && (
          <div className="overflow-x-auto">
            {itemsLoading ? (
              <div className="p-6 space-y-3">{[...Array(4)].map((_, i) => <div key={i} className="animate-pulse h-10 bg-gray-100 dark:bg-gray-800 rounded" />)}</div>
            ) : items.length === 0 ? (
              <div className="p-10 text-center">
                <Wheat className="w-10 h-10 text-gray-200 dark:text-gray-700 mx-auto mb-3" />
                <p className="text-sm text-gray-400 mb-2">No feed items registered</p>
                <button onClick={() => setShowAddFeed(true)} className="text-sm text-[#176B4A] hover:underline">Add first feed item</button>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left border-b border-gray-100 dark:border-gray-800">
                    <th className="px-4 py-3 text-xs font-medium text-gray-500">Name</th>
                    <th className="px-4 py-3 text-xs font-medium text-gray-500">Category</th>
                    <th className="px-4 py-3 text-xs font-medium text-gray-500">Unit</th>
                    <th className="px-4 py-3 text-xs font-medium text-gray-500 text-right">Current Stock</th>
                    <th className="px-4 py-3 text-xs font-medium text-gray-500 text-right">Reorder Level</th>
                    <th className="px-4 py-3 text-xs font-medium text-gray-500 text-right">Days Remaining</th>
                    <th className="px-4 py-3 text-xs font-medium text-gray-500">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                  {items.map((item: any) => {
                    const isLow = item.current_stock <= item.reorder_level;
                    const daysLeft = item.daily_consumption > 0
                      ? Math.floor(item.current_stock / item.daily_consumption)
                      : null;
                    return (
                      <tr key={item.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                        <td className="px-4 py-3">
                          <p className="font-medium text-gray-900 dark:text-white">{item.name}</p>
                          {item.storage_location && <p className="text-xs text-gray-400">{item.storage_location}</p>}
                        </td>
                        <td className="px-4 py-3">{catBadge(item.category)}</td>
                        <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{item.unit}</td>
                        <td className={`px-4 py-3 text-right font-mono font-semibold ${isLow ? 'text-red-600' : 'text-gray-900 dark:text-white'}`}>
                          {fmt(item.current_stock ?? 0)}
                          {isLow && <AlertTriangle className="w-3.5 h-3.5 inline ml-1 text-amber-500" />}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-gray-500">{fmt(item.reorder_level ?? 0)}</td>
                        <td className="px-4 py-3 text-right text-gray-500">{daysLeft !== null ? `${daysLeft}d` : '—'}</td>
                        <td className="px-4 py-3">
                          <div className="flex gap-1.5">
                            <button
                              onClick={() => setShowPurchase(true)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#176B4A] bg-green-50 hover:bg-green-100 dark:bg-green-900/20 rounded-md transition-colors"
                            >
                              <ShoppingCart className="w-3 h-3" />
                              Purchase
                            </button>
                            <button
                              onClick={() => setShowDistribute(true)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#C5A45A] bg-yellow-50 hover:bg-yellow-100 dark:bg-yellow-900/20 rounded-md transition-colors"
                            >
                              <Truck className="w-3 h-3" />
                              Distribute
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* PURCHASES TAB */}
        {tab === 'purchases' && (
          <div>
            <div className="flex justify-end p-3 border-b border-gray-100 dark:border-gray-800">
              <button onClick={() => setShowPurchase(true)} className="flex items-center gap-1.5 px-3 py-2 bg-[#176B4A] hover:bg-green-700 text-white rounded-lg text-sm font-medium transition-colors">
                <PlusCircle className="w-4 h-4" /> Record Purchase
              </button>
            </div>
            <div className="overflow-x-auto">
              {txLoading ? (
                <div className="p-6 space-y-3">{[...Array(4)].map((_, i) => <div key={i} className="animate-pulse h-10 bg-gray-100 dark:bg-gray-800 rounded" />)}</div>
              ) : purchases.length === 0 ? (
                <div className="p-10 text-center"><p className="text-sm text-gray-400">No purchases recorded yet</p></div>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left border-b border-gray-100 dark:border-gray-800">
                      <th className="px-4 py-3 text-xs font-medium text-gray-500">Date</th>
                      <th className="px-4 py-3 text-xs font-medium text-gray-500">Feed Item</th>
                      <th className="px-4 py-3 text-xs font-medium text-gray-500 text-right">Quantity</th>
                      <th className="px-4 py-3 text-xs font-medium text-gray-500 text-right">Unit Cost</th>
                      <th className="px-4 py-3 text-xs font-medium text-gray-500 text-right">Total</th>
                      <th className="px-4 py-3 text-xs font-medium text-gray-500">Supplier</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                    {purchases.map((tx: any) => (
                      <tr key={tx.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                        <td className="px-4 py-3 text-gray-500">{tx.transaction_date}</td>
                        <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{tx.feed_item_name ?? tx.feed_item_id}</td>
                        <td className="px-4 py-3 text-right font-mono">{fmt(tx.quantity)}</td>
                        <td className="px-4 py-3 text-right font-mono text-gray-500">{tx.unit_cost ? fmtCur(tx.unit_cost) : '—'}</td>
                        <td className="px-4 py-3 text-right font-mono font-semibold text-green-700">{tx.unit_cost ? fmtCur(tx.quantity * tx.unit_cost) : '—'}</td>
                        <td className="px-4 py-3 text-gray-500">{tx.supplier_id ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* DISTRIBUTION TAB */}
        {tab === 'distribution' && (
          <div>
            <div className="flex justify-end p-3 border-b border-gray-100 dark:border-gray-800">
              <button onClick={() => setShowDistribute(true)} className="flex items-center gap-1.5 px-3 py-2 bg-[#C5A45A] hover:bg-yellow-600 text-white rounded-lg text-sm font-medium transition-colors">
                <Truck className="w-4 h-4" /> Distribute Feed
              </button>
            </div>
            <div className="overflow-x-auto">
              {distLoading ? (
                <div className="p-6 space-y-3">{[...Array(4)].map((_, i) => <div key={i} className="animate-pulse h-10 bg-gray-100 dark:bg-gray-800 rounded" />)}</div>
              ) : distributions.length === 0 ? (
                <div className="p-10 text-center"><p className="text-sm text-gray-400">No distributions recorded yet</p></div>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left border-b border-gray-100 dark:border-gray-800">
                      <th className="px-4 py-3 text-xs font-medium text-gray-500">Date</th>
                      <th className="px-4 py-3 text-xs font-medium text-gray-500">Feed Item</th>
                      <th className="px-4 py-3 text-xs font-medium text-gray-500">Entity</th>
                      <th className="px-4 py-3 text-xs font-medium text-gray-500">Session</th>
                      <th className="px-4 py-3 text-xs font-medium text-gray-500 text-right">Quantity</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                    {distributions.map((d: any) => (
                      <tr key={d.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                        <td className="px-4 py-3 text-gray-500">{d.distribution_date}</td>
                        <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{d.feed_item_name ?? d.feed_item_id}</td>
                        <td className="px-4 py-3 text-gray-600 dark:text-gray-300 capitalize">{d.entity_type}: {d.entity_id}</td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700 capitalize">{d.session}</span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold">{fmt(d.quantity)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      {showAddFeed && (
        <AddFeedItemModal onClose={() => { setShowAddFeed(false); qc.invalidateQueries({ queryKey: ['feed-items'] }); qc.invalidateQueries({ queryKey: ['feed-summary'] }); }} />
      )}
      {showPurchase && (
        <RecordPurchaseModal onClose={() => { setShowPurchase(false); qc.invalidateQueries({ queryKey: ['feed-items'] }); qc.invalidateQueries({ queryKey: ['feed-transactions'] }); qc.invalidateQueries({ queryKey: ['feed-summary'] }); }} />
      )}
      {showDistribute && (
        <DistributeFeedModal onClose={() => { setShowDistribute(false); qc.invalidateQueries({ queryKey: ['feed-distribution'] }); qc.invalidateQueries({ queryKey: ['feed-summary'] }); }} />
      )}
    </div>
  );
}
