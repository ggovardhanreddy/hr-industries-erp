'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { X, Package, AlertCircle, Loader2, CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface AddItemModalProps {
  onClose: () => void;
  onSaved?: () => void;
}

export function AddItemModal({ onClose, onSaved }: AddItemModalProps) {
  const qc = useQueryClient();

  const [form, setForm] = useState({
    item_code: '',
    item_name: '',
    category: '',
    description: '',
    unit: 'kg',
    unit_price: '',
    min_stock_level: '',
    reorder_level: '',
    industry: '',
  });

  const [err, setErr] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const mutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      api.post<any>('/api/v1/inventory/items', payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['inventory-items'] });
      onSaved?.();
      setSuccess(true);
      setTimeout(onClose, 1200);
    },
    onError: (e: Error) => setErr(e.message),
  });

  const handleSubmit = (ev: React.FormEvent) => {
    ev.preventDefault();
    setErr(null);
    if (!form.item_code.trim()) return setErr('Item Code is required');
    if (!form.item_name.trim()) return setErr('Item Name is required');
    mutation.mutate({
      item_code: form.item_code,
      item_name: form.item_name,
      category: form.category || undefined,
      description: form.description || undefined,
      unit: form.unit || 'kg',
      unit_price: form.unit_price ? Number(form.unit_price) : undefined,
      min_stock_level: form.min_stock_level ? Number(form.min_stock_level) : undefined,
      reorder_level: form.reorder_level ? Number(form.reorder_level) : undefined,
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
            <Package className="w-5 h-5 text-[#142B45] dark:text-blue-300" />
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">Add Inventory Item</h2>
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
              <p className="text-sm text-green-700 dark:text-green-400">Item added successfully!</p>
            </div>
          )}
          {err && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              <p className="text-sm text-red-600 dark:text-red-400">{err}</p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Item Code */}
            <div>
              <label className={labelCls}>
                Item Code <span className="text-red-500">*</span>
              </label>
              <input
                value={form.item_code}
                onChange={set('item_code')}
                placeholder="e.g. FEED-001"
                className={inputCls}
              />
            </div>

            {/* Item Name */}
            <div>
              <label className={labelCls}>
                Item Name <span className="text-red-500">*</span>
              </label>
              <input
                value={form.item_name}
                onChange={set('item_name')}
                placeholder="e.g. Cattle Feed"
                className={inputCls}
              />
            </div>

            {/* Category */}
            <div>
              <label className={labelCls}>Category</label>
              <input
                value={form.category}
                onChange={set('category')}
                placeholder="e.g. feed, medicine, packaging"
                className={inputCls}
              />
            </div>

            {/* Unit */}
            <div>
              <label className={labelCls}>Unit</label>
              <select value={form.unit} onChange={set('unit')} className={inputCls}>
                <option value="kg">kg</option>
                <option value="litre">litre</option>
                <option value="bag">bag</option>
                <option value="box">box</option>
                <option value="pcs">pcs</option>
                <option value="dozen">dozen</option>
                <option value="tonne">tonne</option>
              </select>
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

            {/* Min Stock Level */}
            <div>
              <label className={labelCls}>Min Stock Level</label>
              <input
                type="number"
                min="0"
                value={form.min_stock_level}
                onChange={set('min_stock_level')}
                placeholder="0"
                className={inputCls}
              />
            </div>

            {/* Reorder Level */}
            <div>
              <label className={labelCls}>Reorder Level</label>
              <input
                type="number"
                min="0"
                value={form.reorder_level}
                onChange={set('reorder_level')}
                placeholder="0"
                className={inputCls}
              />
            </div>
          </div>

          {/* Description */}
          <div>
            <label className={labelCls}>Description</label>
            <textarea
              value={form.description}
              onChange={set('description')}
              rows={2}
              placeholder="Optional description…"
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
            Add Item
          </button>
        </div>
      </div>
    </div>
  );
}
