'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import {
  X, ArrowDownToLine, AlertCircle, Loader2, CheckCircle2,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface RecordStockModalProps {
  itemId?: string;
  onClose: () => void;
  onRecorded?: () => void;
}

type TransactionType = 'purchase' | 'consumption' | 'adjustment';

const txTypeOptions: { value: TransactionType; label: string; desc: string; activeCls: string }[] = [
  {
    value: 'purchase',
    label: '📦 Purchase',
    desc: 'Stock received from supplier',
    activeCls: 'border-[#176B4A] bg-[#176B4A]/10 text-[#176B4A] dark:border-green-400 dark:text-green-300',
  },
  {
    value: 'consumption',
    label: '⬇️ Consumption',
    desc: 'Stock used / consumed',
    activeCls: 'border-amber-500 bg-amber-50 text-amber-700 dark:border-amber-400 dark:text-amber-300',
  },
  {
    value: 'adjustment',
    label: '⚙️ Adjustment',
    desc: 'Manual stock correction',
    activeCls: 'border-blue-500 bg-blue-50 text-blue-700 dark:border-blue-400 dark:text-blue-300',
  },
];

export function RecordStockModal({ itemId, onClose, onRecorded }: RecordStockModalProps) {
  const qc = useQueryClient();

  const [form, setForm] = useState({
    item_id: itemId ?? '',
    transaction_type: 'purchase' as TransactionType,
    quantity: '',
    unit_price: '',
    reference: '',
    description: '',
    industry: '',
  });

  const [err, setErr] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  /* Load items only if no itemId provided */
  const { data: itemsData } = useQuery({
    queryKey: ['inventory-items'],
    queryFn: () => api.get<any>('/api/v1/inventory/items'),
    enabled: !itemId,
  });

  const items: any[] = itemId ? [] : (Array.isArray(itemsData) ? itemsData : (itemsData as any)?.data ?? []);

  const mutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      // The API signs the quantity: positive = stock in, negative = stock out.
      api.post<any>(`/api/v1/inventory/items/${payload.item_id}/transaction`, {
        transaction_type: payload.transaction_type,
        transaction_date: new Date().toISOString().slice(0, 10),
        quantity: payload.transaction_type === 'consumption' ? -Math.abs(Number(payload.quantity)) : Number(payload.quantity),
        unit_cost: payload.unit_price,
        reference_type: payload.reference ? 'manual' : undefined,
        notes: [payload.reference, payload.description].filter(Boolean).join(' - ') || undefined,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['inventory-items'] });
      qc.invalidateQueries({ queryKey: ['inventory-transactions'] });
      onRecorded?.();
      setSuccess(true);
      setTimeout(onClose, 1200);
    },
    onError: (e: Error) => setErr(e.message),
  });

  const handleSubmit = (ev: React.FormEvent) => {
    ev.preventDefault();
    setErr(null);
    if (!form.item_id) return setErr('Please select an item');
    if (!form.quantity || Number(form.quantity) <= 0) return setErr('Quantity must be greater than 0');
    mutation.mutate({
      item_id: form.item_id,
      transaction_type: form.transaction_type,
      quantity: Number(form.quantity),
      unit_price: form.unit_price ? Number(form.unit_price) : undefined,
      reference: form.reference || undefined,
      description: form.description || undefined,
      industry: form.industry || undefined,
    });
  };

  const set =
    (key: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm((p) => ({ ...p, [key]: e.target.value }));

  const inputCls =
    'w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#142B45]/30 dark:focus:ring-blue-500/30';
  const labelCls = 'block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1';

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white dark:bg-gray-900 rounded-2xl shadow-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2">
            <ArrowDownToLine className="w-5 h-5 text-[#142B45] dark:text-blue-300" />
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">Record Stock Movement</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          >
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {success && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800">
              <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
              <p className="text-sm text-green-700 dark:text-green-400">Stock movement recorded!</p>
            </div>
          )}
          {err && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              <p className="text-sm text-red-600 dark:text-red-400">{err}</p>
            </div>
          )}

          {/* Item Select — only when no itemId prop */}
          {!itemId && (
            <div>
              <label className={labelCls}>
                Item <span className="text-red-500">*</span>
              </label>
              <select value={form.item_id} onChange={set('item_id')} className={inputCls}>
                <option value="">Select item…</option>
                {items.map((item: any) => (
                  <option key={item.id} value={item.id}>
                    {item.item_name} ({item.item_code})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Transaction Type */}
          <div>
            <label className={labelCls}>Transaction Type</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-1">
              {txTypeOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, transaction_type: opt.value }))}
                  className={cn(
                    'px-3 py-2.5 rounded-lg border-2 text-xs font-medium transition-all text-left',
                    form.transaction_type === opt.value
                      ? opt.activeCls
                      : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-gray-300 dark:hover:border-gray-600',
                  )}
                >
                  <div className="font-semibold">{opt.label}</div>
                  <div className="text-gray-400 dark:text-gray-500 font-normal mt-0.5">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Quantity */}
            <div>
              <label className={labelCls}>
                Quantity <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min="0.001"
                step="0.001"
                value={form.quantity}
                onChange={set('quantity')}
                placeholder="0"
                className={inputCls}
              />
            </div>

            {/* Unit Price */}
            <div>
              <label className={labelCls}>Unit Price (₹)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.unit_price}
                onChange={set('unit_price')}
                placeholder="0.00"
                className={inputCls}
              />
            </div>

            {/* Reference */}
            <div>
              <label className={labelCls}>Reference</label>
              <input
                value={form.reference}
                onChange={set('reference')}
                placeholder="PO#, Invoice#, etc."
                className={inputCls}
              />
            </div>

            {/* Industry */}
            <div>
              <label className={labelCls}>Industry</label>
              <select value={form.industry} onChange={set('industry')} className={inputCls}>
                <option value="">All / General</option>
                <option value="dairy">Dairy</option>
                <option value="poultry">Poultry</option>
                <option value="paper">Paper</option>
                <option value="shared">Shared</option>
              </select>
            </div>
          </div>

          {/* Description */}
          <div>
            <label className={labelCls}>Description / Notes</label>
            <textarea
              value={form.description}
              onChange={set('description')}
              rows={2}
              placeholder="Optional notes about this transaction…"
              className={cn(inputCls, 'resize-none')}
            />
          </div>
        </form>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 dark:border-gray-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit as never}
            disabled={mutation.isPending || success}
            className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold bg-[#142B45] text-white hover:bg-[#1a3659] disabled:opacity-60 transition-colors"
          >
            {mutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
            Record Stock
          </button>
        </div>
      </div>
    </div>
  );
}
