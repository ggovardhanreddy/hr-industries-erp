'use client';

import { useState } from 'react';
import { SHEDS } from '@/lib/sheds';
import { X, ShoppingCart } from 'lucide-react';
import { api } from '@/lib/api/client';
import { useQuery } from '@tanstack/react-query';

interface Props {
  onClose: () => void;
}

export function RecordPurchaseModal({ onClose }: Props) {
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    feed_item_id: '',
    quantity: '',
    transaction_date: today,
    unit_cost: '',
    supplier_id: '',
    reference: '',
    shed: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { data: feedData } = useQuery({
    queryKey: ['feed-items-select'],
    queryFn: () => api.get<any>('/api/v1/feed/items'),
  });
  const feedItems: any[] = Array.isArray(feedData) ? feedData : (feedData as any)?.data ?? [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.feed_item_id) { setError('Please select a feed item'); return; }
    if (!form.shed) { setError('Please choose the shed'); return; }
    if (!form.quantity || Number(form.quantity) <= 0) { setError('Quantity is required'); return; }
    setLoading(true);
    setError('');
    try {
      await api.post('/api/v1/feed/transactions', {
        feed_item_id: form.feed_item_id,
        transaction_type: 'purchase',
        quantity: Number(form.quantity),
        transaction_date: form.transaction_date,
        unit_cost: form.unit_cost ? Number(form.unit_cost) : undefined,
        supplier_id: form.supplier_id || undefined,
        reference: form.reference || undefined,
        shed: form.shed,
      });
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to record purchase');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white dark:bg-gray-900 rounded-xl shadow-xl w-full max-w-md">
        <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-[#176B4A]" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Record Purchase</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && <p className="text-sm text-red-600 bg-red-50 dark:bg-red-900/20 p-3 rounded-lg">{error}</p>}

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Shed <span className="text-red-500">*</span></label>
            <select
              required
              className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#176B4A] outline-none"
              value={form.shed}
              onChange={e => setForm(f => ({ ...f, shed: e.target.value }))}
            >
              <option value="">Select shed…</option>
              {SHEDS.map(s => <option key={s.code} value={s.code}>{s.label}</option>)}
            </select>
            <p className="text-xs text-gray-400 mt-1">Feed stock is kept separately for each shed.</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Feed Item <span className="text-red-500">*</span></label>
            <select
              required
              className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#176B4A] outline-none"
              value={form.feed_item_id}
              onChange={e => setForm(f => ({ ...f, feed_item_id: e.target.value }))}
            >
              <option value="">Select feed item…</option>
              {feedItems.map((fi: any) => <option key={fi.id} value={fi.id}>{fi.name}</option>)}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Quantity <span className="text-red-500">*</span></label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#176B4A] outline-none"
                value={form.quantity}
                onChange={e => setForm(f => ({ ...f, quantity: e.target.value }))}
                placeholder="Amount purchased"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Purchase Date</label>
              <input
                type="date"
                className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#176B4A] outline-none"
                value={form.transaction_date}
                onChange={e => setForm(f => ({ ...f, transaction_date: e.target.value }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Unit Cost (₹)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#176B4A] outline-none"
                value={form.unit_cost}
                onChange={e => setForm(f => ({ ...f, unit_cost: e.target.value }))}
                placeholder="Cost per unit"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Supplier</label>
              <input
                className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#176B4A] outline-none"
                value={form.supplier_id}
                onChange={e => setForm(f => ({ ...f, supplier_id: e.target.value }))}
                placeholder="Supplier name"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Reference / Invoice No.</label>
            <input
              className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#176B4A] outline-none"
              value={form.reference}
              onChange={e => setForm(f => ({ ...f, reference: e.target.value }))}
              placeholder="INV-001"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors">
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 text-sm font-medium bg-[#176B4A] hover:bg-green-700 disabled:opacity-50 text-white rounded-lg transition-colors"
            >
              {loading ? 'Saving…' : 'Record Purchase'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
