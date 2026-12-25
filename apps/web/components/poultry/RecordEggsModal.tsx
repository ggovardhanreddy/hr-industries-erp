'use client';

import { useState } from 'react';
import { X, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useQueryClient } from '@tanstack/react-query';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://hrgroups-api.govardhan-reddy-g-94.workers.dev';

async function apiCall(path: string, options?: RequestInit) {
  const token = document.cookie.match(/hrg_session=([^;]+)/)?.[1];
  const res = await fetch(`${API_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'API error');
  return data;
}

interface RecordEggsModalProps {
  batchId: string;
  batchName: string;
  onClose: () => void;
}

export function RecordEggsModal({ batchId, batchName, onClose }: RecordEggsModalProps) {
  const qc = useQueryClient();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    collection_date: new Date().toISOString().slice(0, 10),
    morning_count: '',
    evening_count: '',
    damaged_eggs: '',
    rejected_eggs: '',
    dispatched_eggs: '',
  });

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  }

  const totalCollected = (Number(form.morning_count) || 0) + (Number(form.evening_count) || 0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.collection_date || !form.morning_count || !form.evening_count) {
      setError('Date, Morning Count and Evening Count are required.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await apiCall(`/api/v1/poultry/batches/${batchId}/eggs`, {
        method: 'POST',
        body: JSON.stringify({
          collection_date: form.collection_date,
          morning_count: Number(form.morning_count),
          evening_count: Number(form.evening_count),
          ...(form.damaged_eggs ? { damaged_eggs: Number(form.damaged_eggs) } : {}),
          ...(form.rejected_eggs ? { rejected_eggs: Number(form.rejected_eggs) } : {}),
          ...(form.dispatched_eggs ? { dispatched_eggs: Number(form.dispatched_eggs) } : {}),
        }),
      });
      await qc.invalidateQueries({ queryKey: ['batch-eggs', batchId] });
      await qc.invalidateQueries({ queryKey: ['poultry-batches'] });
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to record eggs');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-gray-800">
          <div>
            <h2 className="text-base font-semibold text-gray-900 dark:text-white">Record Egg Collection</h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{batchName}</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg px-4 py-3 text-sm text-red-700 dark:text-red-400">
              {error}
            </div>
          )}

          {/* Collection Date */}
          <div>
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
              Collection Date <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              name="collection_date"
              value={form.collection_date}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#176B4A]/30 focus:border-[#176B4A]"
            />
          </div>

          {/* Morning + Evening */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Morning Count <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                name="morning_count"
                value={form.morning_count}
                onChange={handleChange}
                min={0}
                placeholder="0"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#176B4A]/30 focus:border-[#176B4A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Evening Count <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                name="evening_count"
                value={form.evening_count}
                onChange={handleChange}
                min={0}
                placeholder="0"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#176B4A]/30 focus:border-[#176B4A]"
              />
            </div>
          </div>

          {/* Total collected pill */}
          {(form.morning_count || form.evening_count) && (
            <div className="bg-green-50 dark:bg-green-900/20 rounded-lg px-4 py-2.5 flex items-center justify-between">
              <span className="text-xs text-green-700 dark:text-green-400">Total Collected</span>
              <span className="text-sm font-bold text-green-800 dark:text-green-300">{totalCollected.toLocaleString()} eggs</span>
            </div>
          )}

          {/* Damaged + Rejected + Dispatched */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Damaged</label>
              <input
                type="number"
                name="damaged_eggs"
                value={form.damaged_eggs}
                onChange={handleChange}
                min={0}
                placeholder="0"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#176B4A]/30 focus:border-[#176B4A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Rejected</label>
              <input
                type="number"
                name="rejected_eggs"
                value={form.rejected_eggs}
                onChange={handleChange}
                min={0}
                placeholder="0"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#176B4A]/30 focus:border-[#176B4A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Dispatched</label>
              <input
                type="number"
                name="dispatched_eggs"
                value={form.dispatched_eggs}
                onChange={handleChange}
                min={0}
                placeholder="0"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#176B4A]/30 focus:border-[#176B4A]"
              />
            </div>
          </div>

          {/* Footer */}
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={cn(
                'flex items-center gap-1.5 px-5 py-2 text-sm font-medium text-white rounded-lg transition-colors',
                submitting ? 'bg-gray-400 cursor-not-allowed' : 'bg-[#176B4A] hover:bg-[#1a7d57]'
              )}
            >
              <Plus className="w-4 h-4" />
              {submitting ? 'Saving…' : 'Record Eggs'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
