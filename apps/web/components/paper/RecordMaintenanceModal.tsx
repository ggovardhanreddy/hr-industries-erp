'use client';

import { useState } from 'react';
import { X, Plus, Wrench } from 'lucide-react';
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

interface RecordMaintenanceModalProps {
  machineId: string;
  machineName: string;
  onClose: () => void;
}

const EVENT_TYPES = [
  { value: 'breakdown', label: '🔴 Breakdown', color: 'text-red-600' },
  { value: 'scheduled', label: '🟢 Scheduled', color: 'text-green-600' },
  { value: 'repair', label: '🟡 Repair', color: 'text-yellow-600' },
  { value: 'inspection', label: '🔵 Inspection', color: 'text-blue-600' },
];

export function RecordMaintenanceModal({ machineId, machineName, onClose }: RecordMaintenanceModalProps) {
  const qc = useQueryClient();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    event_type: 'scheduled' as 'breakdown' | 'scheduled' | 'repair' | 'inspection',
    start_time: new Date().toISOString().slice(0, 16),
    end_time: '',
    reason: '',
    technician_name: '',
    repair_details: '',
    cost: '',
  });

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.start_time) {
      setError('Start Time is required.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await apiCall(`/api/v1/paper/machines/${machineId}/maintenance`, {
        method: 'POST',
        body: JSON.stringify({
          event_type: form.event_type,
          start_time: form.start_time,
          ...(form.end_time ? { end_time: form.end_time } : {}),
          ...(form.reason ? { reason: form.reason.trim() } : {}),
          ...(form.technician_name ? { technician_name: form.technician_name.trim() } : {}),
          ...(form.repair_details ? { repair_details: form.repair_details.trim() } : {}),
          ...(form.cost ? { cost: Number(form.cost) } : {}),
        }),
      });
      await qc.invalidateQueries({ queryKey: ['machine-maintenance', machineId] });
      await qc.invalidateQueries({ queryKey: ['paper-machines'] });
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to record maintenance');
    } finally {
      setSubmitting(false);
    }
  }

  const eventTypeColor = EVENT_TYPES.find(et => et.value === form.event_type)?.color ?? '';

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-gray-800 sticky top-0 bg-white dark:bg-gray-900 z-10">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center">
              <Wrench className="w-4 h-4 text-orange-600 dark:text-orange-400" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white">Record Maintenance</h2>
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

          {/* Event Type */}
          <div>
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
              Event Type <span className="text-red-500">*</span>
            </label>
            <select
              name="event_type"
              value={form.event_type}
              onChange={handleChange}
              className={cn(
                'w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-300 focus:border-orange-500',
                eventTypeColor
              )}
            >
              {EVENT_TYPES.map(et => (
                <option key={et.value} value={et.value}>{et.label}</option>
              ))}
            </select>
          </div>

          {/* Start + End Time */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Start Time <span className="text-red-500">*</span>
              </label>
              <input
                type="datetime-local"
                name="start_time"
                value={form.start_time}
                onChange={handleChange}
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-300 focus:border-orange-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">End Time</label>
              <input
                type="datetime-local"
                name="end_time"
                value={form.end_time}
                onChange={handleChange}
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-300 focus:border-orange-500"
              />
            </div>
          </div>

          {/* Technician + Cost */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Technician Name</label>
              <input
                type="text"
                name="technician_name"
                value={form.technician_name}
                onChange={handleChange}
                placeholder="Technician"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-300 focus:border-orange-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Cost (₹)</label>
              <input
                type="number"
                name="cost"
                value={form.cost}
                onChange={handleChange}
                min={0}
                step="0.01"
                placeholder="0.00"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-300 focus:border-orange-500"
              />
            </div>
          </div>

          {/* Reason */}
          <div>
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Reason</label>
            <input
              type="text"
              name="reason"
              value={form.reason}
              onChange={handleChange}
              placeholder="Reason for maintenance…"
              className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-300 focus:border-orange-500"
            />
          </div>

          {/* Repair Details */}
          <div>
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Repair Details</label>
            <textarea
              name="repair_details"
              value={form.repair_details}
              onChange={handleChange}
              rows={3}
              placeholder="Describe what was repaired or inspected…"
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
              {submitting ? 'Saving…' : 'Record Maintenance'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
