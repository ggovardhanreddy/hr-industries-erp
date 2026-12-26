'use client';

import { useState } from 'react';
import { X, SlidersHorizontal } from 'lucide-react';
import { api } from '@/lib/api/client';

const inputCls = 'w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#176B4A] outline-none';

/** Wastage / expired write-off / authorised correction. Every entry needs a reason and is kept in the ledger. */
export function AdjustStockModal({ item, onClose }: { item: any; onClose: (saved?: boolean) => void }) {
  const [kind, setKind] = useState<'wastage' | 'expired' | 'adjustment'>('wastage');
  const [qty, setQty] = useState('');
  const [sign, setSign] = useState<'-' | '+'>('-');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(qty);
    if (!(n > 0)) { setError('Enter a quantity above zero'); return; }
    if (reason.trim().length < 3) { setError('A reason is required'); return; }
    setBusy(true); setError('');
    try {
      await api.post(`/api/v1/medicines/items/${item.id}/adjust`, {
        kind, quantity: kind === 'adjustment' && sign === '-' ? -n : n, reason: reason.trim(),
      });
      onClose(true);
    } catch (err: any) { setError(err.message || 'Could not record the adjustment'); }
    finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <form onSubmit={submit} className="bg-white dark:bg-gray-900 rounded-xl shadow-xl w-full max-w-md p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-gray-900 dark:text-white"><SlidersHorizontal className="w-5 h-5 text-[#176B4A]" />Adjust stock</h2>
          <button type="button" onClick={() => onClose()} aria-label="Close"><X className="w-4 h-4" /></button>
        </div>
        <p className="text-sm text-gray-500">{item.name} · currently {Number(item.available_stock ?? item.current_stock ?? 0)} {item.unit} usable</p>
        {error && <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">{error}</p>}
        <div>
          <label className="block text-sm font-medium mb-1">Type</label>
          <select className={inputCls} value={kind} onChange={e => setKind(e.target.value as any)}>
            <option value="wastage">Wastage / spillage</option>
            <option value="expired">Expired stock written off</option>
            <option value="adjustment">Authorised correction (+/−)</option>
          </select>
        </div>
        <div className="flex gap-2">
          {kind === 'adjustment' && (
            <select className={`${inputCls} w-24`} value={sign} onChange={e => setSign(e.target.value as any)} aria-label="Direction"><option value="-">−</option><option value="+">+</option></select>
          )}
          <input type="number" min="0" step="any" className={inputCls} value={qty} onChange={e => setQty(e.target.value)} placeholder={`Quantity (${item.unit})`} />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Reason <span className="text-red-500">*</span></label>
          <textarea rows={2} className={`${inputCls} resize-none`} value={reason} onChange={e => setReason(e.target.value)} />
        </div>
        <div className="flex justify-end gap-3">
          <button type="button" onClick={() => onClose()} className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">Cancel</button>
          <button disabled={busy} className="px-5 py-2 text-sm font-medium bg-[#176B4A] hover:bg-green-800 disabled:opacity-50 text-white rounded-lg">{busy ? 'Saving…' : 'Record'}</button>
        </div>
      </form>
    </div>
  );
}
