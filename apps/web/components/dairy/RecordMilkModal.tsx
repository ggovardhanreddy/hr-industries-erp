'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X, Milk, Loader2 } from 'lucide-react';
import { api } from '@/lib/api/client';
import { cn } from '@/lib/utils';

interface RecordMilkModalProps {
  cowId: string;
  cowName: string;
  onClose: () => void;
}

function todayISO() {
  return new Date().toISOString().split('T')[0];
}

interface MilkFormData {
  collection_date: string;
  morning_qty: string;
  evening_qty: string;
  rejected_qty: string;
  fat_percent: string;
  snf_percent: string;
  notes: string;
}

export function RecordMilkModal({ cowId, cowName, onClose }: RecordMilkModalProps) {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState<MilkFormData>({
    collection_date: todayISO(),
    morning_qty: '',
    evening_qty: '',
    rejected_qty: '0',
    fat_percent: '',
    snf_percent: '',
    notes: '',
  });
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (data: MilkFormData) => {
      const payload: Record<string, unknown> = {
        collection_date: data.collection_date,
        morning_qty: parseFloat(data.morning_qty) || 0,
        evening_qty: parseFloat(data.evening_qty) || 0,
        rejected_qty: parseFloat(data.rejected_qty) || 0,
      };
      if (data.fat_percent) payload.fat_percent = parseFloat(data.fat_percent);
      if (data.snf_percent) payload.snf_percent = parseFloat(data.snf_percent);
      if (data.notes) payload.notes = data.notes;
      return api.post<any>(`/api/v1/dairy/cows/${cowId}/milk`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['today-milk'] });
      queryClient.invalidateQueries({ queryKey: ['dairy-stats'] });
      queryClient.invalidateQueries({ queryKey: ['cow-milk', cowId] });
      onClose();
    },
    onError: (err: Error) => {
      setError(err.message || 'Failed to record milk');
    },
  });

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setError(null);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!formData.morning_qty && !formData.evening_qty) {
      setError('Enter at least morning or evening quantity');
      return;
    }
    mutation.mutate(formData);
  }

  const totalQty =
    (parseFloat(formData.morning_qty) || 0) +
    (parseFloat(formData.evening_qty) || 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative z-10 bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2">
            <Milk className="w-5 h-5 text-blue-500" />
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Record Milk</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">{cowName}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-4 space-y-4">
          {/* Collection Date */}
          <div>
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
              Collection Date
            </label>
            <input
              type="date"
              name="collection_date"
              value={formData.collection_date}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              required
            />
          </div>

          {/* Morning + Evening */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Morning (L) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                name="morning_qty"
                value={formData.morning_qty}
                onChange={handleChange}
                placeholder="0.0"
                min="0"
                step="0.1"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Evening (L) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                name="evening_qty"
                value={formData.evening_qty}
                onChange={handleChange}
                placeholder="0.0"
                min="0"
                step="0.1"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          {/* Total preview */}
          {totalQty > 0 && (
            <div className="flex items-center justify-between px-3 py-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
              <span className="text-xs text-blue-700 dark:text-blue-400 font-medium">Total yield</span>
              <span className="text-sm font-bold text-blue-700 dark:text-blue-400 font-mono">
                {totalQty.toFixed(1)} L
              </span>
            </div>
          )}

          {/* Rejected Qty */}
          <div>
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
              Rejected Qty (L)
            </label>
            <input
              type="number"
              name="rejected_qty"
              value={formData.rejected_qty}
              onChange={handleChange}
              placeholder="0.0"
              min="0"
              step="0.1"
              className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          {/* Fat % + SNF % */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Fat %
              </label>
              <input
                type="number"
                name="fat_percent"
                value={formData.fat_percent}
                onChange={handleChange}
                placeholder="e.g. 4.2"
                min="0"
                max="10"
                step="0.1"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                SNF %
              </label>
              <input
                type="number"
                name="snf_percent"
                value={formData.snf_percent}
                onChange={handleChange}
                placeholder="e.g. 8.5"
                min="0"
                max="15"
                step="0.1"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
              Notes
            </label>
            <textarea
              name="notes"
              value={formData.notes}
              onChange={handleChange}
              placeholder="Any observations..."
              rows={2}
              className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
            />
          </div>

          {/* Error */}
          {error && (
            <div className="px-3 py-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
              <p className="text-xs text-red-700 dark:text-red-400">{error}</p>
            </div>
          )}

          {/* Footer buttons */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-600 dark:text-gray-400 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={mutation.isPending}
              className={cn(
                'flex items-center gap-2 px-4 py-2 text-sm font-medium text-white rounded-lg transition-colors',
                mutation.isPending
                  ? 'bg-blue-400 cursor-not-allowed'
                  : 'bg-blue-600 hover:bg-blue-700'
              )}
            >
              {mutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving…
                </>
              ) : (
                <>
                  <Milk className="w-4 h-4" />
                  Save Record
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
