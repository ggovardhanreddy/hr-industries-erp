'use client';

import { useState } from 'react';
import { X, Plus, TrendingUp } from 'lucide-react';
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

interface RecordProductionModalProps {
  machineId: string;
  machineName: string;
  onClose: () => void;
}

const SHIFTS = [
  { value: 'morning', label: 'Morning' },
  { value: 'evening', label: 'Evening' },
  { value: 'night', label: 'Night' },
  { value: 'full_day', label: 'Full Day' },
];

export function RecordProductionModal({ machineId, machineName, onClose }: RecordProductionModalProps) {
  const qc = useQueryClient();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    production_date: new Date().toISOString().slice(0, 10),
    shift: 'morning' as 'morning' | 'evening' | 'night' | 'full_day',
    target_output: '',
    actual_output: '',
    unit: 'kg',
    wastage: '',
    quality_result: '',
    production_cost: '',
    notes: '',
  });

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  }

  const efficiency =
    form.target_output && form.actual_output && Number(form.target_output) > 0
      ? ((Number(form.actual_output) / Number(form.target_output)) * 100).toFixed(1)
      : null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.production_date || !form.actual_output) {
      setError('Production Date and Actual Output are required.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await apiCall(`/api/v1/paper/machines/${machineId}/production`, {
        method: 'POST',
        body: JSON.stringify({
          production_date: form.production_date,
          shift: form.shift,
          ...(form.target_output ? { target_output: Number(form.target_output) } : {}),
          actual_output: Number(form.actual_output),
          unit: form.unit || 'kg',
          ...(form.wastage ? { wastage: Number(form.wastage) } : {}),
          ...(form.quality_result ? { quality_result: form.quality_result.trim() } : {}),
          ...(form.production_cost ? { production_cost: Number(form.production_cost) } : {}),
          ...(form.notes ? { notes: form.notes.trim() } : {}),
        }),
      });
      await qc.invalidateQueries({ queryKey: ['machine-production', machineId] });
      await qc.invalidateQueries({ queryKey: ['paper-machines'] });
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to record production');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-gray-800 sticky top-0 bg-white dark:bg-gray-900 z-10">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white">Record Production</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">{machineName}</p>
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

          {/* Date + Shift */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Production Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                name="production_date"
                value={form.production_date}
                onChange={handleChange}
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#176B4A]/30 focus:border-[#176B4A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Shift</label>
              <select
                name="shift"
                value={form.shift}
                onChange={handleChange}
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#176B4A]/30 focus:border-[#176B4A]"
              >
                {SHIFTS.map(s => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Target + Actual Output */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Target Output</label>
              <input
                type="number"
                name="target_output"
                value={form.target_output}
                onChange={handleChange}
                min={0}
                step="0.01"
                placeholder="0"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#176B4A]/30 focus:border-[#176B4A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Actual Output <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                name="actual_output"
                value={form.actual_output}
                onChange={handleChange}
                min={0}
                step="0.01"
                placeholder="0"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#176B4A]/30 focus:border-[#176B4A]"
              />
            </div>
          </div>

          {/* Efficiency pill */}
          {efficiency && (
            <div className={cn(
              'rounded-lg px-4 py-2.5 flex items-center justify-between',
              Number(efficiency) >= 100
                ? 'bg-green-50 dark:bg-green-900/20'
                : Number(efficiency) >= 80
                ? 'bg-yellow-50 dark:bg-yellow-900/20'
                : 'bg-red-50 dark:bg-red-900/20'
            )}>
              <span className="text-xs text-gray-600 dark:text-gray-400">Efficiency</span>
              <span className={cn(
                'text-sm font-bold',
                Number(efficiency) >= 100
                  ? 'text-green-700 dark:text-green-300'
                  : Number(efficiency) >= 80
                  ? 'text-yellow-700 dark:text-yellow-300'
                  : 'text-red-700 dark:text-red-300'
              )}>
                {efficiency}%
              </span>
            </div>
          )}

          {/* Unit + Wastage */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Unit</label>
              <input
                type="text"
                name="unit"
                value={form.unit}
                onChange={handleChange}
                placeholder="kg"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#176B4A]/30 focus:border-[#176B4A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Wastage</label>
              <input
                type="number"
                name="wastage"
                value={form.wastage}
                onChange={handleChange}
                min={0}
                step="0.01"
                placeholder="0"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#176B4A]/30 focus:border-[#176B4A]"
              />
            </div>
          </div>

          {/* Quality + Production Cost */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Quality Result</label>
              <input
                type="text"
                name="quality_result"
                value={form.quality_result}
                onChange={handleChange}
                placeholder="e.g. Pass / Grade A"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#176B4A]/30 focus:border-[#176B4A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Production Cost (₹)</label>
              <input
                type="number"
                name="production_cost"
                value={form.production_cost}
                onChange={handleChange}
                min={0}
                step="0.01"
                placeholder="0.00"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#176B4A]/30 focus:border-[#176B4A]"
              />
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Notes</label>
            <textarea
              name="notes"
              value={form.notes}
              onChange={handleChange}
              rows={2}
              placeholder="Additional notes…"
              className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#176B4A]/30 focus:border-[#176B4A] resize-none"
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
                submitting ? 'bg-gray-400 cursor-not-allowed' : 'bg-[#176B4A] hover:bg-[#1a7d57]'
              )}
            >
              <Plus className="w-4 h-4" />
              {submitting ? 'Saving…' : 'Record Production'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
