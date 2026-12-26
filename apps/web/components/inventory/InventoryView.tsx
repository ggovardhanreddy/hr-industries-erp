'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { Package, Search, AlertTriangle, Plus, ArrowDownToLine } from 'lucide-react';
import { formatCurrency, cn } from '@/lib/utils';
import { AddItemModal } from '@/components/inventory/AddItemModal';
import { RecordStockModal } from '@/components/inventory/RecordStockModal';

const categoryColors: Record<string, string> = {
  feed:        'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  medicine:    'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  equipment:   'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
  packaging:   'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
  chemical:    'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
  raw_material:'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
};

export function InventoryView() {
  const [search, setSearch] = useState('');
  const [showAddItem, setShowAddItem] = useState(false);
  const [showRecordStock, setShowRecordStock] = useState(false);
  const [stockItemId, setStockItemId] = useState<string | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['inventory-items'],
    queryFn: () => api.get<any>('/api/v1/inventory/items'),
  });

  const allItems: any[] = Array.isArray(data) ? data : (data as any)?.data || [];

  const items = allItems.filter(item =>
    !search ||
    item.item_name?.toLowerCase().includes(search.toLowerCase()) ||
    item.item_code?.toLowerCase().includes(search.toLowerCase())
  );

  const lowStockCount = allItems.filter(
    item => (item.current_stock ?? 0) <= (item.min_stock_level ?? 0)
  ).length;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Package className="w-6 h-6 text-[#142B45] dark:text-blue-300" />
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Inventory</h1>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Track stock levels, manage items and monitor low inventory
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => { setStockItemId(null); setShowRecordStock(true); }}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-[#142B45] text-[#142B45] dark:border-blue-400 dark:text-blue-300 text-sm font-semibold hover:bg-[#142B45]/5 transition-colors"
          >
            <ArrowDownToLine className="w-4 h-4" />
            Record Stock
          </button>
          <button
            onClick={() => setShowAddItem(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#142B45] text-white text-sm font-semibold hover:bg-[#1a3659] transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Item
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Total Items</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">
            {isLoading ? '—' : allItems.length}
          </p>
          <p className="text-xs text-gray-400 mt-1">In inventory</p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-amber-200 dark:border-amber-900/30 p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
            Low Stock Items
          </p>
          <p className={cn(
            'text-2xl font-bold mt-1',
            lowStockCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-gray-900 dark:text-white'
          )}>
            {isLoading ? '—' : lowStockCount}
          </p>
          <p className="text-xs text-gray-400 mt-1">At or below minimum</p>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search item name or code..."
          className="w-full pl-9 pr-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#142B45]"
        />
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
        {isLoading ? (
          <div className="p-8 flex justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#142B45]" />
          </div>
        ) : error ? (
          <div className="p-8 text-center text-red-500 text-sm">Failed to load inventory data.</div>
        ) : items.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-100 dark:border-gray-700">
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Item Code</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Item Name</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Category</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Current Stock</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Min Stock</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Unit Cost</th>
                  <th className="text-center text-xs font-medium text-gray-500 px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                {items.map((item: any) => {
                  const isLow = (item.current_stock ?? 0) <= (item.min_stock_level ?? 0);
                  return (
                    <tr
                      key={item.id}
                      className={cn(
                        'transition-colors',
                        isLow
                          ? 'bg-amber-50 dark:bg-amber-900/10 hover:bg-amber-100 dark:hover:bg-amber-900/20'
                          : 'hover:bg-gray-50 dark:hover:bg-gray-800/30'
                      )}
                    >
                      <td className="px-4 py-3 font-mono text-xs text-gray-500 dark:text-gray-400">
                        {item.item_code}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-medium text-gray-900 dark:text-white">
                          {item.item_name}
                        </span>
                        {isLow && (
                          <span className="ml-2 inline-flex items-center gap-0.5 text-xs text-amber-600 font-medium">
                            <AlertTriangle className="w-3 h-3" /> Low
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn(
                          'text-xs px-2 py-0.5 rounded-full font-medium capitalize',
                          categoryColors[item.category] ?? 'bg-gray-100 text-gray-600'
                        )}>
                          {item.category ?? '—'}
                        </span>
                      </td>
                      <td className={cn(
                        'px-4 py-3 text-right font-mono font-semibold',
                        isLow ? 'text-amber-700 dark:text-amber-400' : 'text-gray-900 dark:text-white'
                      )}>
                        {item.current_stock?.toLocaleString() ?? 0}
                        <span className="text-xs text-gray-400 ml-1">{item.unit}</span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-gray-500 dark:text-gray-400">
                        {item.min_stock_level?.toLocaleString() ?? 0}
                        <span className="text-xs text-gray-400 ml-1">{item.unit}</span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-gray-900 dark:text-white">
                        {formatCurrency(item.unit_cost ?? 0)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {item.source && item.source !== 'inventory' ? (
                          <a href={item.source === 'feed' ? '/feed' : '/medicines'} className="text-xs text-blue-700 hover:underline">Manage in {item.source === 'feed' ? 'Feed' : 'Medicines'}</a>
                        ) : (
                        <button
                          onClick={() => { setStockItemId(item.id); setShowRecordStock(true); }}
                          className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-md bg-[#142B45]/5 hover:bg-[#142B45]/10 dark:bg-blue-900/20 dark:hover:bg-blue-900/30 text-[#142B45] dark:text-blue-300 font-medium transition-colors"
                        >
                          <ArrowDownToLine className="w-3 h-3" />
                          Stock
                        </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center">
            <Package className="w-10 h-10 text-gray-200 dark:text-gray-700 mx-auto mb-3" />
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {search ? 'No items match your search.' : 'No inventory items found.'}
            </p>
          </div>
        )}
      </div>

      {showAddItem && (
        <AddItemModal onClose={() => setShowAddItem(false)} />
      )}
      {showRecordStock && (
        <RecordStockModal
          itemId={stockItemId ?? undefined}
          onClose={() => { setShowRecordStock(false); setStockItemId(null); }}
        />
      )}
    </div>
  );
}
