'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { Plus, Recycle, TrendingUp, Package, IndianRupee } from 'lucide-react';
import { RecordCollectionModal } from './RecordCollectionModal';
import { RecordDungSaleModal } from './RecordDungSaleModal';

interface DungViewProps {
  initialSummary: any;
  initialCollections: any[];
  initialSales: any[];
}

export function DungView({ initialSummary, initialCollections, initialSales }: DungViewProps) {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'collections' | 'sales' | 'summary'>('collections');
  const [showCollection, setShowCollection] = useState(false);
  const [showSale, setShowSale] = useState(false);

  const { data: summary } = useQuery({
    queryKey: ['dung', 'summary'],
    queryFn: () => api.get('/api/v1/dung/summary'),
    initialData: initialSummary,
  });

  const { data: collectionsData } = useQuery({
    queryKey: ['dung', 'collections'],
    queryFn: () => api.get('/api/v1/dung/collections'),
    initialData: { data: initialCollections },
  });

  const { data: salesData } = useQuery({
    queryKey: ['dung', 'sales'],
    queryFn: () => api.get('/api/v1/dung/sales'),
    initialData: { data: initialSales },
  });

  const collections: any[] = Array.isArray(collectionsData) ? collectionsData : (collectionsData as any)?.data ?? [];
  const sales: any[] = Array.isArray(salesData) ? salesData : (salesData as any)?.data ?? [];

  const fmt = (n: number) => new Intl.NumberFormat('en-IN').format(n);
  const fmtCur = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(n);
  const refresh = () => qc.invalidateQueries({ queryKey: ['dung'] });

  const monthlyTotal = collections.reduce((s: number, c: any) => s + (c.quantity ?? 0), 0);
  const outstanding = sales.filter((s: any) => !s.payment_received).reduce((t: number, s: any) => t + (s.total_amount ?? 0), 0);

<<<<<<< HEAD
  // Build monthly bar chart data from collections
  const monthBuckets: Record<string, number> = {};
  collections.forEach((c: any) => {
    if (!c.date) return;
    const mon = c.date.slice(0, 7); // "YYYY-MM"
=======
  const monthBuckets: Record<string, number> = {};
  collections.forEach((c: any) => {
    if (!c.date) return;
    const mon = c.date.slice(0, 7);
>>>>>>> feature/journal-photos-eartag
    monthBuckets[mon] = (monthBuckets[mon] ?? 0) + (c.quantity ?? 0);
  });
  const chartMonths = Object.keys(monthBuckets).sort().slice(-6);
  const maxVal = Math.max(1, ...chartMonths.map(m => monthBuckets[m]));
<<<<<<< HEAD

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
=======
  const MONTH_NAMES = ['','Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

  return (
    <div className="p-6 space-y-6">
>>>>>>> feature/journal-photos-eartag
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Recycle className="w-7 h-7" style={{ color: '#176B4A' }} />
          <h1 className="text-2xl font-bold" style={{ color: '#142B45' }}>Dung Management</h1>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowSale(true)}
            className="px-4 py-2 rounded-lg border text-sm font-medium"
            style={{ borderColor: '#142B45', color: '#142B45' }}>
            Record Sale
          </button>
          <button onClick={() => setShowCollection(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-white text-sm font-medium"
            style={{ backgroundColor: '#176B4A' }}>
            <Plus className="w-4 h-4" /> Record Collection
          </button>
        </div>
      </div>

<<<<<<< HEAD
      {/* Summary Cards */}
=======
>>>>>>> feature/journal-photos-eartag
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Collected (kg)', value: fmt(summary?.total_collected_kg ?? monthlyTotal), icon: Package, color: '#142B45' },
          { label: 'Total Revenue', value: fmtCur(summary?.total_revenue ?? 0), icon: IndianRupee, color: '#176B4A' },
          { label: 'Outstanding', value: fmtCur(summary?.outstanding ?? outstanding), icon: TrendingUp, color: '#B45309' },
          { label: 'Collections This Month', value: fmt(summary?.collections_this_month ?? collections.length), icon: Recycle, color: '#C5A45A' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-white rounded-xl border p-4 flex items-center gap-3">
            <Icon className="w-6 h-6 flex-shrink-0" style={{ color }} />
            <div>
              <p className="text-xs text-gray-500">{label}</p>
              <p className="text-xl font-bold" style={{ color }}>{value}</p>
            </div>
          </div>
        ))}
      </div>

<<<<<<< HEAD
      {/* Tabs */}
      <div className="flex gap-1 border-b">
        {(['collections', 'sales', 'summary'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium capitalize border-b-2 transition-colors ${
              tab === t ? 'border-green-700 text-green-700' : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}>
            {t}
          </button>
        ))}
      </div>

      {/* Tab: Collections */}
=======
      <div className="flex gap-1 border-b">
        {(['collections', 'sales', 'summary'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={\`px-4 py-2 text-sm font-medium capitalize border-b-2 transition-colors \${
              tab === t ? 'border-green-700 text-green-700' : 'border-transparent text-gray-500 hover:text-gray-700'
            }\`}>{t}</button>
        ))}
      </div>

>>>>>>> feature/journal-photos-eartag
      {tab === 'collections' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  <th className="text-left px-4 py-3">Date</th>
                  <th className="text-left px-4 py-3">Source</th>
                  <th className="text-right px-4 py-3">Quantity</th>
                  <th className="text-left px-4 py-3">Processing</th>
                  <th className="text-left px-4 py-3">Worker</th>
                  <th className="text-left px-4 py-3">Storage</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {collections.length === 0 ? (
                  <tr><td colSpan={6} className="text-center py-12 text-gray-400">No collections recorded yet</td></tr>
                ) : collections.map((c: any) => (
                  <tr key={c.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">{new Date(c.date).toLocaleDateString('en-IN')}</td>
                    <td className="px-4 py-3 capitalize">{c.source_label ?? c.source_type}</td>
                    <td className="px-4 py-3 text-right font-mono">{fmt(c.quantity)} {c.unit}</td>
                    <td className="px-4 py-3 text-gray-500 capitalize">{c.processing_type ?? '—'}</td>
                    <td className="px-4 py-3 text-gray-500">{c.worker_name ?? '—'}</td>
                    <td className="px-4 py-3 text-gray-500">{c.storage_location ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {collections.length > 0 && (
            <div className="text-right text-sm text-gray-500">
              Monthly Total: <span className="font-semibold" style={{ color: '#142B45' }}>{fmt(monthlyTotal)} kg</span>
            </div>
          )}
        </div>
      )}

<<<<<<< HEAD
      {/* Tab: Sales */}
=======
>>>>>>> feature/journal-photos-eartag
      {tab === 'sales' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  <th className="text-left px-4 py-3">Date</th>
                  <th className="text-left px-4 py-3">Customer</th>
                  <th className="text-right px-4 py-3">Qty (kg)</th>
                  <th className="text-right px-4 py-3">Rate/kg</th>
                  <th className="text-right px-4 py-3">Amount</th>
                  <th className="text-center px-4 py-3">Paid</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {sales.length === 0 ? (
                  <tr><td colSpan={6} className="text-center py-12 text-gray-400">No sales recorded yet</td></tr>
                ) : sales.map((s: any) => (
                  <tr key={s.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">{new Date(s.sale_date).toLocaleDateString('en-IN')}</td>
                    <td className="px-4 py-3 font-medium">{s.customer_name}</td>
                    <td className="px-4 py-3 text-right">{fmt(s.quantity)}</td>
                    <td className="px-4 py-3 text-right">{s.rate_per_kg ? fmtCur(s.rate_per_kg) : '—'}</td>
                    <td className="px-4 py-3 text-right font-semibold">{s.total_amount ? fmtCur(s.total_amount) : '—'}</td>
                    <td className="px-4 py-3 text-center">
<<<<<<< HEAD
                      <span className={`text-xs px-2 py-1 rounded-full font-medium ${s.payment_received ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
=======
                      <span className={\`text-xs px-2 py-1 rounded-full font-medium \${s.payment_received ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}\`}>
>>>>>>> feature/journal-photos-eartag
                        {s.payment_received ? 'Yes' : 'Pending'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {outstanding > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm">
              <span className="text-amber-700 font-medium">Outstanding Receivables: </span>
              <span className="font-bold text-amber-800">{fmtCur(outstanding)}</span>
            </div>
          )}
        </div>
      )}

<<<<<<< HEAD
      {/* Tab: Summary (bar chart + revenue) */}
      {tab === 'summary' && (
        <div className="space-y-6">
          {/* Bar chart */}
=======
      {tab === 'summary' && (
        <div className="space-y-6">
>>>>>>> feature/journal-photos-eartag
          <div className="bg-white rounded-xl border p-6">
            <h3 className="font-semibold mb-4" style={{ color: '#142B45' }}>Monthly Collection (kg)</h3>
            {chartMonths.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-8">No collection data yet</p>
            ) : (
              <div className="flex items-end gap-3 h-40">
                {chartMonths.map(mon => {
                  const val = monthBuckets[mon];
                  const pct = (val / maxVal) * 100;
<<<<<<< HEAD
                  const label = mon.slice(5); // "MM"
                  const months = ['','Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
                  const monthLabel = months[parseInt(label, 10)] ?? label;
                  return (
                    <div key={mon} className="flex flex-col items-center gap-1 flex-1">
                      <span className="text-xs text-gray-500 font-mono">{fmt(val)}</span>
                      <div className="w-full rounded-t-md" style={{ height: `${pct}%`, minHeight: 4, backgroundColor: '#176B4A' }} />
=======
                  const monthLabel = MONTH_NAMES[parseInt(mon.slice(5), 10)] ?? mon.slice(5);
                  return (
                    <div key={mon} className="flex flex-col items-center gap-1 flex-1">
                      <span className="text-xs text-gray-500 font-mono">{fmt(val)}</span>
                      <div className="w-full rounded-t-md" style={{ height: \`\${pct}%\`, minHeight: 4, backgroundColor: '#176B4A' }} />
>>>>>>> feature/journal-photos-eartag
                      <span className="text-xs text-gray-500">{monthLabel}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
<<<<<<< HEAD

          {/* Revenue summary */}
=======
>>>>>>> feature/journal-photos-eartag
          <div className="bg-white rounded-xl border p-6">
            <h3 className="font-semibold mb-4" style={{ color: '#142B45' }}>Revenue Summary</h3>
            <div className="grid grid-cols-2 gap-4">
              {[
                { label: 'Total Sales Value', value: fmtCur(sales.reduce((t: number, s: any) => t + (s.total_amount ?? 0), 0)) },
                { label: 'Received', value: fmtCur(sales.filter((s: any) => s.payment_received).reduce((t: number, s: any) => t + (s.total_amount ?? 0), 0)) },
                { label: 'Pending', value: fmtCur(outstanding) },
                { label: 'No. of Sales', value: fmt(sales.length) },
              ].map(({ label, value }) => (
                <div key={label} className="p-3 rounded-lg bg-gray-50">
                  <p className="text-xs text-gray-500">{label}</p>
                  <p className="font-bold text-lg" style={{ color: '#142B45' }}>{value}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

<<<<<<< HEAD
      {/* Modals */}
=======
>>>>>>> feature/journal-photos-eartag
      {showCollection && <RecordCollectionModal onClose={() => { setShowCollection(false); refresh(); }} />}
      {showSale && <RecordDungSaleModal onClose={() => { setShowSale(false); refresh(); }} />}
    </div>
  );
}
