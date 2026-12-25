'use client';

import { useState } from 'react';
import { X, Bird, Plus } from 'lucide-react';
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

interface AddBatchModalProps {
  onClose: () => void;
}

const BIRD_TYPES = [
  { value: 'broiler', label: 'Broiler' },
  { value: 'layer', label: 'Layer' },
  { value: 'breeder', label: 'Breeder' },
  { value: 'other', label: 'Other' },
];

export function AddBatchModal({ onClose }: AddBatchModalProps) {
  const qc = useQueryClient();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    batch_id: '',
    batch_name: '',
    breed: '',
    bird_type: '' as '' | 'broiler' | 'layer' | 'breeder' | 'other',
    arrival_date: new Date().toISOString().slice(0, 10),
    initial_quantity: '',
    purchase_rate: '',
    house_location: '',
    notes: '',
  });

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.batch_id.trim() || !form.batch_name.trim() || !form.arrival_date || !form.initial_quantity) {
      setError('Please fill in all required fields.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await apiCall('/api/v1/poultry/batches', {
        method: 'POST',
        body: JSON.stringify({
          batch_id: form.batch_id.trim(),
          batch_name: form.batch_name.trim(),
          ...(form.breed ? { breed: form.breed.trim() } : {}),
          ...(form.bird_type ? { bird_type: form.bird_type } : {}),
          arrival_date: form.arrival_date,
          initial_quantity: Number(form.initial_quantity),
          ...(form.purchase_rate ? { purchase_rate: Number(form.purchase_rate) } : {}),
          ...(form.house_location ? { house_location: form.house_location.trim() } : {}),
          ...(form.notes ? { notes: form.notes.trim() } : {}),
        }),
      });
      await qc.invalidateQueries({ queryKey: ['poultry-batches'] });
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to create batch');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-gray-800 sticky top-0 bg-white dark:bg-gray-900 z-10">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
              <Bird className="w-4 h-4 text-purple-600 dark:text-purple-400" />
            </div>
            <h2 className="text-base font-semibold text-gray-900 dark:text-white">New Poultry Batch</h2>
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

          {/* Row: Batch ID + Batch Name */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Batch ID <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="batch_id"
                value={form.batch_id}
                onChange={handleChange}
                placeholder="e.g. BT-2024-001"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#142B45]/30 focus:border-[#142B45] dark:focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Batch Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="batch_name"
                value={form.batch_name}
                onChange={handleChange}
                placeholder="e.g. Summer Broiler 2024"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#142B45]/30 focus:border-[#142B45] dark:focus:border-blue-500"
              />
            </div>
          </div>

          {/* Row: Bird Type + Breed */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Bird Type</label>
              <select
                name="bird_type"
                value={form.bird_type}
                onChange={handleChange}
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#142B45]/30 focus:border-[#142B45] dark:focus:border-blue-500"
              >
                <option value="">Select type…</option>
                {BIRD_TYPES.map(bt => (
                  <option key={bt.value} value={bt.value}>{bt.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Breed</label>
              <input
                type="text"
                name="breed"
                value={form.breed}
                onChange={handleChange}
                placeholder="e.g. Ross 308"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#142B45]/30 focus:border-[#142B45] dark:focus:border-blue-500"
              />
            </div>
          </div>

          {/* Row: Arrival Date + Initial Quantity */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Arrival Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                name="arrival_date"
                value={form.arrival_date}
                onChange={handleChange}
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#142B45]/30 focus:border-[#142B45] dark:focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Initial Quantity <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                name="initial_quantity"
                value={form.initial_quantity}
                onChange={handleChange}
                min={1}
                placeholder="0"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#142B45]/30 focus:border-[#142B45] dark:focus:border-blue-500"
              />
            </div>
          </div>

          {/* Row: Purchase Rate + House Location */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Purchase Rate / Bird (₹)</label>
              <input
                type="number"
                name="purchase_rate"
                value={form.purchase_rate}
                onChange={handleChange}
                min={0}
                step="0.01"
                placeholder="0.00"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#142B45]/30 focus:border-[#142B45] dark:focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">House / Location</label>
              <input
                type="text"
                name="house_location"
                value={form.house_location}
                onChange={handleChange}
                placeholder="e.g. Shed A"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#142B45]/30 focus:border-[#142B45] dark:focus:border-blue-500"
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
              rows={3}
              placeholder="Additional notes…"
              className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#142B45]/30 focus:border-[#142B45] dark:focus:border-blue-500 resize-none"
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
                submitting
                  ? 'bg-gray-400 cursor-not-allowed'
                  : 'bg-[#142B45] hover:bg-[#1a3658]'
              )}
            >
              <Plus className="w-4 h-4" />
              {submitting ? 'Creating…' : 'Create Batch'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
