'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { Pill, PlusCircle, AlertTriangle, Calendar, Package, Stethoscope, Pencil, Archive, Search, Eye, SlidersHorizontal, X } from 'lucide-react';
import { MedicineDetailsDialog } from './MedicineDetailsDialog';
import { AdjustStockModal } from './AdjustStockModal';
import { AiAssistSettings } from './LabelScanner';
import { DOSAGE_FORMS, CATEGORIES } from '@/lib/medicine-label';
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

type StockStatus = 'healthy' | 'low' | 'out_of_stock' | 'expired';
function statusOf(i: any): StockStatus {
  const avail = Number(i.available_stock ?? i.current_stock ?? 0);
  if (Number(i.expired_qty ?? 0) > 0 && avail <= 0) return 'expired';
  if (avail <= 0) return 'out_of_stock';
  if (avail <= Number(i.reorder_level ?? 0)) return 'low';
  return 'healthy';
}
const STATUS_BADGE: Record<StockStatus, { label: string; cls: string }> = {
  healthy: { label: 'In stock', cls: 'bg-green-100 text-green-800' },
  low: { label: 'Low', cls: 'bg-orange-100 text-orange-800' },
  out_of_stock: { label: 'Out of stock', cls: 'bg-red-100 text-red-700' },
  expired: { label: 'Expired', cls: 'bg-red-100 text-red-700' },
};
const daysTo = (d?: string | null) => (d ? Math.ceil((new Date(d).getTime() - Date.now()) / 86400000) : null);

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
  const [detailId, setDetailId] = useState<string | null>(null);
  const [adjustItem, setAdjustItem] = useState<any | null>(null);
  const [preview, setPreview] = useState<any | null>(null);
  const [notice, setNotice] = useState('');
  const [showAi, setShowAi] = useState(false);
  const [q, setQ] = useState('');
  const [fCat, setFCat] = useState('');
  const [fForm, setFForm] = useState('');
  const [fStatus, setFStatus] = useState('');
  const [fExpiry, setFExpiry] = useState('');
  const [sort, setSort] = useState('name');
  const refresh = () => {
    for (const k of ['medicines-items', 'medicines-summary', 'medicine-detail', 'medicine-summary-one', 'medicine-ledger', 'medicines-low-stock']) qc.invalidateQueries({ queryKey: [k] });
  };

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

  const filtered = items.filter((i: any) => {
    const t = q.trim().toLowerCase();
    if (t && ![i.name, i.generic_name, i.brand_name].some((v: any) => String(v ?? '').toLowerCase().includes(t))) return false;
    if (fCat && String(i.category).toLowerCase() !== fCat) return false;
    if (fForm && i.dosage_form !== fForm) return false;
    if (fStatus && statusOf(i) !== fStatus) return false;
    if (fExpiry) {
      const d = daysTo(i.nearest_expiry);
      if (fExpiry === 'expired' && !(Number(i.expired_qty ?? 0) > 0)) return false;
      if (fExpiry === 'soon' && !(Number(i.expiring_batches ?? 0) > 0)) return false;
      if (fExpiry === 'none' && d !== null) return false;
    }
    return true;
  }).sort((a: any, b: any) => sort === 'stock_asc' ? Number(a.available_stock ?? 0) - Number(b.available_stock ?? 0)
    : sort === 'stock_desc' ? Number(b.available_stock ?? 0) - Number(a.available_stock ?? 0)
    : String(a.name).localeCompare(String(b.name)));
  const counts = {
    total: items.length,
    low: items.filter((i: any) => statusOf(i) === 'low').length,
    out: items.filter((i: any) => statusOf(i) === 'out_of_stock').length,
    soon: items.filter((i: any) => Number(i.expiring_batches ?? 0) > 0).length,
    expired: items.filter((i: any) => Number(i.expired_qty ?? 0) > 0).length,
  };
  // Stock is only added up across the same unit: mixing ml with tablets would be meaningless.
  const byUnit: Record<string, number> = {};
  for (const i of items) byUnit[i.unit] = (byUnit[i.unit] ?? 0) + Number(i.available_stock ?? 0);
  const units = Object.keys(byUnit);
  const hasFilter = !!(q || fCat || fForm || fStatus || fExpiry);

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
          <button onClick={() => setShowAi(true)} className="px-3 py-2 border border-gray-200 text-gray-600 rounded-lg text-sm hover:bg-gray-50">AI assist</button>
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
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {[
          { k: 'Total Medicines', v: fmt(counts.total), sub: 'Registered', cls: 'border-gray-100' , txt: 'text-gray-900 dark:text-white' },
          { k: 'Available Stock', v: units.length === 1 ? `${fmt(byUnit[units[0]])} ${units[0]}` : units.length === 0 ? '0' : 'Mixed units', sub: units.length > 1 ? units.map(u => `${fmt(byUnit[u])} ${u}`).join(' · ') : 'Usable, not expired', cls: 'border-green-100', txt: 'text-green-700' },
          { k: 'Low Stock', v: fmt(counts.low), sub: 'At or below reorder level', cls: 'border-orange-100', txt: 'text-orange-600' },
          { k: 'Out of Stock', v: fmt(counts.out), sub: 'Nothing usable', cls: 'border-red-100', txt: 'text-red-600' },
          { k: 'Expiring Soon', v: fmt(counts.soon), sub: 'Batch within 30 days', cls: 'border-yellow-200', txt: 'text-yellow-700' },
          { k: 'Expired', v: fmt(counts.expired), sub: 'Has expired stock', cls: 'border-red-200', txt: 'text-red-700' },
        ].map(c => (
          <div key={c.k} className={`bg-white dark:bg-gray-900 rounded-xl border ${c.cls} p-4`}>
            <p className="text-xs text-gray-500 dark:text-gray-400">{c.k}</p>
            <p className={`text-xl font-bold mt-1 ${c.txt}`}>{c.v}</p>
            <p className="text-[11px] text-gray-400 mt-1 leading-tight">{c.sub}</p>
          </div>
        ))}
      </div>
      {notice && <p className="text-sm text-green-800 bg-green-50 border border-green-100 rounded-lg px-3 py-2">{notice}</p>}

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
          <div>
            <div className="p-4 flex flex-wrap gap-2 items-center border-b border-gray-50 dark:border-gray-800">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" />
                <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search name, generic name or brand"
                  className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800" />
              </div>
              {[
                [fCat, setFCat, 'All categories', CATEGORIES.map(c => [c, c.charAt(0).toUpperCase() + c.slice(1)])],
                [fForm, setFForm, 'All dosage forms', DOSAGE_FORMS.map(c => [c, c])],
                [fStatus, setFStatus, 'Any stock status', [['healthy', 'In stock'], ['low', 'Low'], ['out_of_stock', 'Out of stock'], ['expired', 'Expired']]],
                [fExpiry, setFExpiry, 'Any expiry', [['soon', 'Expiring soon'], ['expired', 'Has expired stock'], ['none', 'No expiry recorded']]],
              ].map(([val, setter, ph, opts]: any, idx) => (
                <select key={idx} value={val} onChange={e => setter(e.target.value)} className="px-2 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800">
                  <option value="">{ph}</option>
                  {opts.map(([v, l]: string[]) => <option key={v} value={v}>{l}</option>)}
                </select>
              ))}
              <select value={sort} onChange={e => setSort(e.target.value)} className="px-2 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800" aria-label="Sort">
                <option value="name">Sort: Name A–Z</option>
                <option value="stock_asc">Sort: Stock low → high</option>
                <option value="stock_desc">Sort: Stock high → low</option>
              </select>
              {hasFilter && <button onClick={() => { setQ(''); setFCat(''); setFForm(''); setFStatus(''); setFExpiry(''); }} className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800"><X className="w-3 h-3" />Clear</button>}
            </div>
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
            ) : filtered.length === 0 ? (
              <p className="p-10 text-center text-sm text-gray-400">No medicines match these filters.</p>
            ) : (
              <>
              {actionError && <p className="m-4 text-sm text-red-600 bg-red-50 dark:bg-red-900/20 p-3 rounded-lg">{actionError}</p>}
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left border-b border-gray-100 dark:border-gray-800">
                    {['Photo', 'Medicine Name', 'Brand', 'Category', 'Dosage Form'].map(h => <th key={h} className="px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400">{h}</th>)}
                    <th className="px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 text-right">Available Stock</th>
                    <th className="px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 text-right">Reorder Level</th>
                    <th className="px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                  {filtered.map((item: any) => {
                    const status = statusOf(item);
                    const badge = STATUS_BADGE[status];
                    const avail = Number(item.available_stock ?? item.current_stock ?? 0);
                    const soon = Number(item.expiring_batches ?? 0) > 0;
                    return (
                      <tr key={item.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors cursor-pointer" onClick={() => setDetailId(item.id)}>
                        <td className="px-4 py-3" onClick={e => { e.stopPropagation(); if (item.photo_url) setPreview(item); else setDetailId(item.id); }}>
                          <AuthImage src={item.photo_url} alt={item.name} className="w-11 h-11 rounded-lg object-cover"
                            fallback={<div className="w-11 h-11 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center" title="No photo"><Pill className="w-5 h-5 text-gray-400" /></div>} />
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-gray-900 dark:text-white">{item.name}</p>
                          {item.generic_name && <p className="text-xs text-gray-400">{item.generic_name}</p>}
                        </td>
                        <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{item.brand_name || <span className="text-gray-300">—</span>}</td>
                        <td className="px-4 py-3">{categoryBadge(item.category)}</td>
                        <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{item.dosage_form || <span className="text-gray-300">—</span>}</td>
                        <td className="px-4 py-3 text-right">
                          <span className={`font-mono font-semibold ${status === 'healthy' ? 'text-gray-900 dark:text-white' : status === 'low' ? 'text-orange-600' : 'text-red-600'}`}>{fmt(avail)}</span>
                          <span className="text-xs text-gray-400 ml-1">{item.unit}</span>
                          <div className="mt-0.5 flex justify-end gap-1">
                            {status !== 'healthy' && <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${badge.cls}`}>{badge.label}</span>}
                            {soon && <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-yellow-100 text-yellow-800">Expiring soon</span>}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-gray-500">{fmt(item.reorder_level ?? 0)}</td>
                        <td className="px-4 py-3 whitespace-nowrap" onClick={e => e.stopPropagation()}>
                          <button onClick={() => setDetailId(item.id)} className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 rounded-md"><Eye className="w-3 h-3" /> View</button>
                          <button onClick={() => setStockModal({ id: item.id, name: item.name })} className="ml-2 inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#176B4A] bg-green-50 hover:bg-green-100 dark:bg-green-900/20 rounded-md"><Package className="w-3 h-3" /> Add Stock</button>
                          <button onClick={() => setEditItem(item)} className="ml-2 inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 rounded-md"><Pencil className="w-3 h-3" /> Edit</button>
                          <button onClick={() => setAdjustItem(item)} className="ml-2 inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-orange-700 bg-orange-50 hover:bg-orange-100 rounded-md"><SlidersHorizontal className="w-3 h-3" /> Adjust</button>
                          <button onClick={() => archiveItem(item)} className="ml-2 inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 dark:bg-red-900/20 rounded-md"><Archive className="w-3 h-3" /> Archive</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              </>
            )}
            </div>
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
        <AddMedicineModal onClose={(saved?: boolean) => { setShowAddMed(false); refresh(); if (saved) setNotice('Medicine added.'); }} />
      )}
      {editItem && (
        <AddMedicineModal item={editItem} onClose={(saved?: boolean) => { setEditItem(null); refresh(); if (saved) setNotice('Medicine updated.'); }} />
      )}
      {stockModal && (
        <AddMedicineStockModal
          medicineId={stockModal.id}
          medicineName={stockModal.name}
          onClose={() => { setStockModal(null); refresh(); }}
        />
      )}
      {adminModal && (
        <RecordAdministrationModal onClose={() => { setAdminModal(false); refresh(); }} />
      )}
      {showAi && <AiAssistSettings onClose={() => setShowAi(false)} />}
      {adjustItem && (
        <AdjustStockModal item={adjustItem} onClose={(saved?: boolean) => { setAdjustItem(null); refresh(); if (saved) setNotice('Stock adjustment recorded.'); }} />
      )}
      {detailId && (
        <MedicineDetailsDialog id={detailId} onClose={() => setDetailId(null)}
          onEdit={(it) => { setEditItem(it); }}
          onAddStock={(it) => setStockModal({ id: it.id, name: it.name })} />
      )}
      {preview && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setPreview(null)}>
          <AuthImage src={preview.photo_url} alt={preview.name} className="max-h-[85vh] max-w-[92vw] object-contain rounded-lg" />
        </div>
      )}
    </div>
  );
}
