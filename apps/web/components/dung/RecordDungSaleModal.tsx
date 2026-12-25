'use client';

import { useState } from 'react';
import { api } from '@/lib/api/client';
import { X } from 'lucide-react';

const UNITS = ['kg','tonne','cart'];

export function RecordDungSaleModal({ onClose }: { onClose: () => void }) {
  const today = new Date().toISOString().split('T')[0];
  const [form, setForm] = useState({
    sale_date: today, customer_name: '', quantity: '', unit: 'kg',
    rate_per_kg: '', notes: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));
<<<<<<< HEAD
  const total = form.quantity && form.rate_per_kg
    ? Number(form.quantity) * Number(form.rate_per_kg) : null;
=======
  const total = form.quantity && form.rate_per_kg ? Number(form.quantity) * Number(form.rate_per_kg) : null;
>>>>>>> feature/journal-photos-eartag
  const fmtCur = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(n);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customer_name.trim()) { setError('Customer name is required'); return; }
    if (!form.quantity || Number(form.quantity) <= 0) { setError('Quantity must be > 0'); return; }
    setLoading(true); setError('');
    try {
      await api.post('/api/v1/dung/sales', {
<<<<<<< HEAD
        sale_date: form.sale_date,
        customer_name: form.customer_name,
        quantity: Number(form.quantity),
        unit: form.unit,
        rate_per_kg: form.rate_per_kg ? Number(form.rate_per_kg) : null,
        total_amount: total,
        notes: form.notes || null,
=======
        sale_date: form.sale_date, customer_name: form.customer_name,
        quantity: Number(form.quantity), unit: form.unit,
        rate_per_kg: form.rate_per_kg ? Number(form.rate_per_kg) : null,
        total_amount: total, notes: form.notes || null,
>>>>>>> feature/journal-photos-eartag
      });
      onClose();
    } catch (err: any) {
      setError(err?.message ?? 'Failed to save');
    } finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md mx-4 p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold" style={{ color: '#142B45' }}>Record Dung Sale</h2>
          <button onClick={onClose}><X className="w-5 h-5 text-gray-400" /></button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          {error && <p className="text-sm text-red-600 bg-red-50 p-2 rounded">{error}</p>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Sale Date</label>
              <input type="date" value={form.sale_date} onChange={e => set('sale_date', e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Customer Name *</label>
              <input value={form.customer_name} onChange={e => set('customer_name', e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2" required />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Quantity *</label>
              <input type="number" min="0.01" step="0.01" value={form.quantity} onChange={e => set('quantity', e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2" required />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Unit</label>
              <select value={form.unit} onChange={e => set('unit', e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2">
                {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
            <div>
<<<<<<< HEAD
              <label className="block text-xs font-medium text-gray-600 mb-1">Rate per kg (₹)</label>
=======
              <label className="block text-xs font-medium text-gray-600 mb-1">Rate per kg (Rs.)</label>
>>>>>>> feature/journal-photos-eartag
              <input type="number" min="0" step="0.01" value={form.rate_per_kg} onChange={e => set('rate_per_kg', e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2" />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-gray-600 mb-1">Notes</label>
              <textarea value={form.notes} onChange={e => set('notes', e.target.value)} rows={2}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 resize-none" />
            </div>
          </div>
          {total !== null && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-sm flex justify-between items-center">
              <span className="text-gray-600">Total Amount</span>
              <span className="font-bold text-lg" style={{ color: '#176B4A' }}>{fmtCur(total)}</span>
            </div>
          )}
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2 rounded-lg border text-sm font-medium text-gray-600 hover:bg-gray-50">Cancel</button>
            <button type="submit" disabled={loading}
              className="flex-1 px-4 py-2 rounded-lg text-white text-sm font-medium disabled:opacity-60"
              style={{ backgroundColor: '#176B4A' }}>
<<<<<<< HEAD
              {loading ? 'Saving…' : 'Record Sale'}
=======
              {loading ? 'Saving...' : 'Record Sale'}
>>>>>>> feature/journal-photos-eartag
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
