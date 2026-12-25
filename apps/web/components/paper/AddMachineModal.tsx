'use client';

import { useState } from 'react';
import { X, Factory, Plus } from 'lucide-react';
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

interface AddMachineModalProps {
  onClose: () => void;
}

const MACHINE_STATUSES = [
  { value: 'active', label: 'Active' },
  { value: 'idle', label: 'Idle' },
  { value: 'maintenance', label: 'Maintenance' },
  { value: 'breakdown', label: 'Breakdown' },
];

export function AddMachineModal({ onClose }: AddMachineModalProps) {
  const qc = useQueryClient();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    machine_id: '',
    machine_name: '',
    manufacturer: '',
    model: '',
    serial_number: '',
    purchase_value: '',
    installation_date: '',
    location: '',
    department: '',
    operator_name: '',
    status: 'idle',
    notes: '',
  });

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.machine_id.trim() || !form.machine_name.trim()) {
      setError('Machine ID and Machine Name are required.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await apiCall('/api/v1/paper/machines', {
        method: 'POST',
        body: JSON.stringify({
          machine_id: form.machine_id.trim(),
          machine_name: form.machine_name.trim(),
          ...(form.manufacturer ? { manufacturer: form.manufacturer.trim() } : {}),
          ...(form.model ? { model: form.model.trim() } : {}),
          ...(form.serial_number ? { serial_number: form.serial_number.trim() } : {}),
          ...(form.purchase_value ? { purchase_value: Number(form.purchase_value) } : {}),
          ...(form.installation_date ? { installation_date: form.installation_date } : {}),
          ...(form.location ? { location: form.location.trim() } : {}),
          ...(form.department ? { department: form.department.trim() } : {}),
          ...(form.operator_name ? { operator_name: form.operator_name.trim() } : {}),
          status: form.status,
          ...(form.notes ? { notes: form.notes.trim() } : {}),
        }),
      });
      await qc.invalidateQueries({ queryKey: ['paper-machines'] });
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to create machine');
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
            <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
              <Factory className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <h2 className="text-base font-semibold text-gray-900 dark:text-white">Register New Machine</h2>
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

          {/* Machine ID + Name */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Machine ID <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="machine_id"
                value={form.machine_id}
                onChange={handleChange}
                placeholder="e.g. PM-001"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#176B4A]/30 focus:border-[#176B4A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Machine Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="machine_name"
                value={form.machine_name}
                onChange={handleChange}
                placeholder="e.g. Paper Pulp Mixer"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#176B4A]/30 focus:border-[#176B4A]"
              />
            </div>
          </div>

          {/* Manufacturer + Model */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Manufacturer</label>
              <input
                type="text"
                name="manufacturer"
                value={form.manufacturer}
                onChange={handleChange}
                placeholder="e.g. Voith"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#176B4A]/30 focus:border-[#176B4A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Model</label>
              <input
                type="text"
                name="model"
                value={form.model}
                onChange={handleChange}
                placeholder="Model number"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#176B4A]/30 focus:border-[#176B4A]"
              />
            </div>
          </div>

          {/* Serial Number + Purchase Value */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Serial Number</label>
              <input
                type="text"
                name="serial_number"
                value={form.serial_number}
                onChange={handleChange}
                placeholder="SN-XXXXXXX"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#176B4A]/30 focus:border-[#176B4A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Purchase Value (₹)</label>
              <input
                type="number"
                name="purchase_value"
                value={form.purchase_value}
                onChange={handleChange}
                min={0}
                step="0.01"
                placeholder="0.00"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#176B4A]/30 focus:border-[#176B4A]"
              />
            </div>
          </div>

          {/* Installation Date + Status */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Installation Date</label>
              <input
                type="date"
                name="installation_date"
                value={form.installation_date}
                onChange={handleChange}
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#176B4A]/30 focus:border-[#176B4A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Status</label>
              <select
                name="status"
                value={form.status}
                onChange={handleChange}
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#176B4A]/30 focus:border-[#176B4A]"
              >
                {MACHINE_STATUSES.map(s => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Location + Department */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Location</label>
              <input
                type="text"
                name="location"
                value={form.location}
                onChange={handleChange}
                placeholder="e.g. Hall B, Unit 2"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#176B4A]/30 focus:border-[#176B4A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Department</label>
              <input
                type="text"
                name="department"
                value={form.department}
                onChange={handleChange}
                placeholder="e.g. Pulping"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#176B4A]/30 focus:border-[#176B4A]"
              />
            </div>
          </div>

          {/* Operator Name */}
          <div>
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Operator Name</label>
            <input
              type="text"
              name="operator_name"
              value={form.operator_name}
              onChange={handleChange}
              placeholder="Assigned operator"
              className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#176B4A]/30 focus:border-[#176B4A]"
            />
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
              {submitting ? 'Registering…' : 'Register Machine'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
