'use client';

import { useState } from 'react';
import { X, Plus, AlertTriangle } from 'lucide-react';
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

interface RecordMortalityModalProps {
  batchId: string;
  batchName: string;
  onClose: () => void;
}

export function RecordMortalityModal({ batchId, batchName, onClose }: RecordMortalityModalProps) {
  const qc = useQueryClient();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    record_date: new Date().toISOString().slice(0, 10),
    opening_count: '',
    birds_received: '',
    mortality: '',
    mortality_reason: '',
    birds_sold: '',
  });

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  }

  const closingCount =
    (Number(form.opening_count) || 0) +
    (Number(form.birds_received) || 0) -
    (Number(form.mortality) || 0) -
    (Number(form.birds_sold) || 0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.record_date || !form.opening_count) {
      setError('Date and Opening Count are required.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await apiCall(`/api/v1/poultry/batches/${batchId}/birds`, {
        method: 'POST',
        body: JSON.stringify({
          record_date: form.record_date,
          opening_count: Number(form.opening_count),
          ...(form.birds_received ? { birds_received: Number(form.birds_received) } : {}),
          ...(form.mortality ? { mortality: Number(form.mortality) } : {}),
          ...(form.mortality_reason ? { mortality_reason: form.mortality_reason.trim() } : {}),
          ...(form.birds_sold ? { birds_sold: Number(form.birds_sold) } : {}),
        }),
      });
      await qc.invalidateQueries({ queryKey: ['batch-birds', batchId] });
      await qc.invalidateQueries({ queryKey: ['poultry-batches'] });
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to record bird count');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4 text-orange-600 dark:text-orange-400" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white">Record Bird Count</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">{batchName}</p>
            </div>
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

          {/* Date */}
          <div>
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
              Record Date <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              name="record_date"
              value={form.record_date}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-300 focus:border-orange-500"
            />
          </div>

          {/* Opening + Received */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Opening Count <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                name="opening_count"
                value={form.opening_count}
                onChange={handleChange}
                min={0}
                placeholder="0"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-300 focus:border-orange-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">New Arrivals</label>
              <input
                type="number"
                name="birds_received"
                value={form.birds_received}
                onChange={handleChange}
                min={0}
                placeholder="0"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-300 focus:border-orange-500"
              />
            </div>
          </div>

          {/* Mortality + Birds Sold */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Mortality Count</label>
              <input
                type="number"
                name="mortality"
                value={form.mortality}
                onChange={handleChange}
                min={0}
                placeholder="0"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-300 focus:border-orange-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Birds Sold</label>
              <input
                type="number"
                name="birds_sold"
                value={form.birds_sold}
                onChange={handleChange}
                min={0}
                placeholder="0"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-300 focus:border-orange-500"
              />
            </div>
          </div>

          {/* Closing count pill */}
          {form.opening_count && (
            <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg px-4 py-2.5 flex items-center justify-between">
              <span className="text-xs text-blue-700 dark:text-blue-400">Closing Count</span>
              <span className="text-sm font-bold text-blue-800 dark:text-blue-300">{Math.max(0, closingCount).toLocaleString()} birds</span>
            </div>
          )}

          {/* Mortality Reason */}
          <div>
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Mortality Reason</label>
            <textarea
              name="mortality_reason"
              value={form.mortality_reason}
              onChange={handleChange}
              rows={2}
              placeholder="e.g. Disease, heat stress, injury…"
              className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-300 focus:border-orange-500 resize-none"
            />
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
                submitting ? 'bg-gray-400 cursor-not-allowed' : 'bg-orange-600 hover:bg-orange-700'
              )}
            >
              <Plus className="w-4 h-4" />
              {submitting ? 'Saving…' : 'Record Count'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
