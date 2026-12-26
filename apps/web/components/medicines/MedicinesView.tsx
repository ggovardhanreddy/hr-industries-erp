'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { Pill, PlusCircle, AlertTriangle, Calendar, Package, Stethoscope, Pencil, Archive } from 'lucide-react';
import { AddMedicineModal } from './AddMedicineModal';
import { AddMedicineStockModal } from './AddMedicineStockModal';
import { RecordAdministrationModal } from './RecordAdministrationModal';
import { AuthImage } from '@/components/shared/AuthImage';

const fmt = (n: number) => new Intl.NumberFormat('en-IN').format(n);

const CATEGORY_COLORS: Record<string, string> = {
  antibiotic:   'bg-red-100 text-red-700',
  antiparasitic:'bg-orange-100 text-orange-700',
  vitamin:      'bg-yellow-100 text-yellow-800',
  vaccine:      'bg-blue-100 text-blue-700',
  supplement:   'bg-green-100 text-green-700',
  analgesic:    'bg-purple-100 text-purple-700',
  hormonal:     'bg-pink-100 text-pink-700',
  other:        'bg-gray-100 text-gray-600',
};

function categoryBadge(cat: string) {
  const cls = CATEGORY_COLORS[cat?.toLowerCase()] ?? CATEGORY_COLORS.other;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${cls}`}>
      {cat || 'Other'}
    </span>
  );
}

type Tab = 'stock' | 'prescriptions' | 'alerts';

interface Props {
  initialSummary?: any;
  initialItems?: any[];
}

export function MedicinesView({ initialSummary, initialItems }: Props) {
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('stock');
  const [showAddMed, setShowAddMed] = useState(false);
  const [stockModal, setStockModal] = useState<{ id: string; name: string } | null>(null);
  const [adminModal, setAdminModal] = useState(false);
  const [editItem, setEditItem] = useState<any | null>(null);
  const [actionError, setActionError] = useState('');

  const archiveItem = async (item: any) => {
    if (!window.confirm(`Archive ${item.name}? It will be hidden from lists; stock history is kept.`)) return;
    setActionError('');
    try {
      await api.delete(`/api/v1/medicines/items/${item.id}`);
      qc.invalidateQueries({ queryKey: ['medicines-items'] });
      qc.invalidateQueries({ queryKey: ['medicines-summary'] });
    } catch (err: any) {
      setActionError(err.message || 'Could not archive medicine');
    }
  };

  const { data: summary } = useQuery({
    queryKey: ['medicines-summary'],
    queryFn: () => api.get<any>('/api/v1/medicines/summary'),
    initialData: initialSummary,
  });

  const { data: itemsData, isLoading: itemsLoading } = useQuery({
    queryKey: ['medicines-items'],
    queryFn: () => api.get<any>('/api/v1/medicines/items'),
    initialData: initialItems,
  });

  const { data: prescData, isLoading: prescLoading } = useQuery({
    queryKey: ['medicines-prescriptions'],
    queryFn: () => api.get<any>('/api/v1/medicines/prescriptions'),
    enabled: tab === 'prescriptions',
  });

  const { data: lowStockData } = useQuery({
    queryKey: ['medicines-low-stock'],
    queryFn: () => api.get<any>('/api/v1/medicines/items?low_stock=true'),
    enabled: tab === 'alerts',
  });

  const { data: expiringData } = useQuery({
    queryKey: ['medicines-expiring'],
    queryFn: () => api.get<any>('/api/v1/medicines/batches/expiring'),
    enabled: tab === 'alerts',
  });

  const items: any[] = Array.isArray(itemsData) ? itemsData : (itemsData as any)?.data ?? [];
  const prescriptions: any[] = Array.isArray(prescData) ? prescData : (prescData as any)?.data ?? [];
  const lowStock: any[] = Array.isArray(lowStockData) ? lowStockData : (lowStockData as any)?.data ?? [];
  const expiring: any[] = Array.isArray(expiringData) ? expiringData : (expiringData as any)?.data ?? [];

  const tabs = [
    { id: 'stock' as Tab, label: 'Stock' },
    { id: 'prescriptions' as Tab, label: 'Prescriptions' },
    { id: 'alerts' as Tab, label: 'Low Stock & Expiring' },
  ];

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Pill className="w-6 h-6 text-[#176B4A]" />
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Medicine Inventory</h1>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400">Track medicines, prescriptions, and administration</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setAdminModal(true)}
            className="flex items-center gap-1.5 px-3 py-2 border border-[#176B4A] text-[#176B4A] rounded-lg text-sm font-medium hover:bg-green-50 transition-colors"
          >
            <Stethoscope className="w-4 h-4" />
            Record Admin
          </button>
          <button
            onClick={() => setShowAddMed(true)}
            className="flex items-center gap-1.5 px-3 py-2 bg-[#176B4A] hover:bg-green-700 text-white rounded-lg text-sm font-medium transition-colors"
          >
            <PlusCircle className="w-4 h-4" />
            Add Medicine
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Total Items</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">{fmt(summary?.total_items ?? items.length)}</p>
          <p className="text-xs text-gray-400 mt-1">Medicines registered</p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-amber-100 dark:border-amber-900/30 p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Low Stock</p>
          <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">{fmt(summary?.low_stock_count ?? 0)}</p>
          <p className="text-xs text-gray-400 mt-1">Below reorder level</p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-red-100 dark:border-red-900/30 p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Expiring Soon</p>
          <p className="text-2xl font-bold text-red-600 dark:text-red-400 mt-1">{fmt(summary?.expiring_count ?? 0)}</p>
          <p className="text-xs text-gray-400 mt-1">Within 30 days</p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-blue-100 dark:border-blue-900/30 p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Schedules Today</p>
          <p className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1">{fmt(summary?.today_schedules ?? 0)}</p>
          <p className="text-xs text-gray-400 mt-1">Administrations due</p>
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
                  ? 'border-[#176B4A] text-[#176B4A]'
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
              <div className="p-6 space-y-3">
                {[...Array(5)].map((_, i) => <div key={i} className="animate-pulse h-10 bg-gray-100 dark:bg-gray-800 rounded" />)}
              </div>
            ) : items.length === 0 ? (
              <div className="p-10 text-center">
                <Pill className="w-10 h-10 text-gray-200 dark:text-gray-700 mx-auto mb-3" />
                <p className="text-sm text-gray-400 mb-2">No medicines registered yet</p>
                <button onClick={() => setShowAddMed(true)} className="text-sm text-[#176B4A] hover:underline">Add first medicine</button>
              </div>
            ) : (
              <>
              {actionError && <p className="m-4 text-sm text-red-600 bg-red-50 dark:bg-red-900/20 p-3 rounded-lg">{actionError}</p>}
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left border-b border-gray-100 dark:border-gray-800">
                    <th className="px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400">Name</th>
                    <th className="px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400">Category</th>
                    <th className="px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400">Unit</th>
                    <th className="px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 text-right">Current Stock</th>
                    <th className="px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 text-right">Reorder Level</th>
                    <th className="px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                  {items.map((item: any) => {
                    const isLow = item.current_stock <= item.reorder_level;
                    return (
                      <tr key={item.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <AuthImage src={item.photo_url} alt={item.name} className="w-9 h-9 rounded-md object-cover flex-shrink-0"
                              fallback={<div className="w-9 h-9 rounded-md bg-gray-100 dark:bg-gray-800 flex items-center justify-center"><Pill className="w-4 h-4 text-gray-400" /></div>} />
                            <div>
                              <p className="font-medium text-gray-900 dark:text-white">{item.name}</p>
                              {item.generic_name && <p className="text-xs text-gray-400">{item.generic_name}</p>}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">{categoryBadge(item.category)}</td>
                        <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{item.unit}</td>
                        <td className={`px-4 py-3 text-right font-mono font-semibold ${isLow ? 'text-red-600 dark:text-red-400' : 'text-gray-900 dark:text-white'}`}>
                          {fmt(item.current_stock ?? 0)}
                          {isLow && <AlertTriangle className="w-3.5 h-3.5 inline ml-1 text-amber-500" />}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-gray-500">{fmt(item.reorder_level ?? 0)}</td>
                        <td className="px-4 py-3">
                          <button
                            onClick={() => setStockModal({ id: item.id, name: item.name })}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#176B4A] bg-green-50 hover:bg-green-100 dark:bg-green-900/20 dark:hover:bg-green-900/40 rounded-md transition-colors"
                          >
                            <Package className="w-3 h-3" />
                            Add Stock
                          </button>
                          <button onClick={() => setEditItem(item)} className="ml-2 inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 rounded-md">
                            <Pencil className="w-3 h-3" /> Edit
                          </button>
                          <button onClick={() => archiveItem(item)} className="ml-2 inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 dark:bg-red-900/20 rounded-md">
                            <Archive className="w-3 h-3" /> Archive
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              </>
            )}
          </div>
        )}

        {/* PRESCRIPTIONS TAB */}
        {tab === 'prescriptions' && (
          <div className="overflow-x-auto">
            {prescLoading ? (
              <div className="p-6 space-y-3">
                {[...Array(4)].map((_, i) => <div key={i} className="animate-pulse h-10 bg-gray-100 dark:bg-gray-800 rounded" />)}
              </div>
            ) : prescriptions.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm text-gray-400">No prescriptions recorded yet</p>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left border-b border-gray-100 dark:border-gray-800">
                    <th className="px-4 py-3 text-xs font-medium text-gray-500">Entity</th>
                    <th className="px-4 py-3 text-xs font-medium text-gray-500">Vet</th>
                    <th className="px-4 py-3 text-xs font-medium text-gray-500">Date</th>
                    <th className="px-4 py-3 text-xs font-medium text-gray-500">Diagnosis</th>
                    <th className="px-4 py-3 text-xs font-medium text-gray-500">Medicines</th>
                    <th className="px-4 py-3 text-xs font-medium text-gray-500">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                  {prescriptions.map((rx: any) => (
                    <tr key={rx.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-900 dark:text-white capitalize">{rx.entity_type}: {rx.entity_id}</p>
                      </td>
                      <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{rx.vet_name}</td>
                      <td className="px-4 py-3 text-gray-500">{rx.prescription_date}</td>
                      <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{rx.diagnosis}</td>
                      <td className="px-4 py-3 text-center">{rx.items?.length ?? '-'}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                          rx.status === 'completed' ? 'bg-green-100 text-green-700' :
                          rx.status === 'active' ? 'bg-blue-100 text-blue-700' :
                          'bg-gray-100 text-gray-600'
                        }`}>{rx.status ?? 'active'}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* ALERTS TAB */}
        {tab === 'alerts' && (
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {/* Low Stock Section */}
            <div className="p-4">
              <div className="flex items-center gap-2 mb-3">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                <h3 className="font-semibold text-sm text-gray-900 dark:text-white">Low Stock Items</h3>
              </div>
              {lowStock.length === 0 ? (
                <p className="text-sm text-gray-400 py-2">No low stock items 🎉</p>
              ) : (
                <div className="space-y-2">
                  {lowStock.map((item: any) => (
                    <div key={item.id} className="flex items-center justify-between p-3 bg-amber-50 dark:bg-amber-900/10 rounded-lg">
                      <div>
                        <p className="font-medium text-sm text-gray-900 dark:text-white">{item.name}</p>
                        <p className="text-xs text-gray-500">{categoryBadge(item.category)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-amber-600">{fmt(item.current_stock)} {item.unit}</p>
                        <p className="text-xs text-gray-400">Reorder: {fmt(item.reorder_level)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Expiring Section */}
            <div className="p-4">
              <div className="flex items-center gap-2 mb-3">
                <Calendar className="w-4 h-4 text-red-500" />
                <h3 className="font-semibold text-sm text-gray-900 dark:text-white">Expiring within 30 Days</h3>
              </div>
              {expiring.length === 0 ? (
                <p className="text-sm text-gray-400 py-2">No batches expiring soon 🎉</p>
              ) : (
                <div className="space-y-2">
                  {expiring.map((batch: any) => (
                    <div key={batch.id} className="flex items-center justify-between p-3 bg-red-50 dark:bg-red-900/10 rounded-lg">
                      <div>
                        <p className="font-medium text-sm text-gray-900 dark:text-white">{batch.medicine_name ?? batch.medicine_id}</p>
                        <p className="text-xs text-gray-500">Batch: {batch.batch_number}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-red-600">{batch.expiry_date}</p>
                        <p className="text-xs text-gray-400">Qty: {fmt(batch.quantity)} {batch.unit}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      {showAddMed && (
        <AddMedicineModal onClose={() => { setShowAddMed(false); qc.invalidateQueries({ queryKey: ['medicines-items'] }); qc.invalidateQueries({ queryKey: ['medicines-summary'] }); }} />
      )}
      {editItem && (
        <AddMedicineModal item={editItem} onClose={() => { setEditItem(null); qc.invalidateQueries({ queryKey: ['medicines-items'] }); qc.invalidateQueries({ queryKey: ['medicines-summary'] }); }} />
      )}
      {stockModal && (
        <AddMedicineStockModal
          medicineId={stockModal.id}
          medicineName={stockModal.name}
          onClose={() => { setStockModal(null); qc.invalidateQueries({ queryKey: ['medicines-items'] }); }}
        />
      )}
      {adminModal && (
        <RecordAdministrationModal onClose={() => { setAdminModal(false); qc.invalidateQueries({ queryKey: ['medicines-summary'] }); }} />
      )}
    </div>
  );
}
