'use client';

import { useState } from 'react';
import { X, Stethoscope } from 'lucide-react';
import { api } from '@/lib/api/client';
import { useQuery } from '@tanstack/react-query';

interface Props {
  cowId?: string;
  cowName?: string;
  onClose: () => void;
}

export function RecordAdministrationModal({ cowId, cowName, onClose }: Props) {
  const today = new Date().toISOString().slice(0, 10);
  const now = new Date().toTimeString().slice(0, 5);

  const [form, setForm] = useState({
    medicine_id: '',
    entity_type: 'cow',
    entity_id: cowId ?? '',
    entity_label: cowName ?? '',
    admin_date: today,
    admin_time: now,
    quantity_used: '',
    notes: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { data: medsData } = useQuery({
    queryKey: ['medicines-items-select'],
    queryFn: () => api.get<any>('/api/v1/medicines/items'),
  });
  const meds: any[] = Array.isArray(medsData) ? medsData : (medsData as any)?.data ?? [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.medicine_id) { setError('Please select a medicine'); return; }
    if (!form.quantity_used || Number(form.quantity_used) <= 0) { setError('Quantity used is required'); return; }
    setLoading(true);
    setError('');
    try {
      await api.post('/api/v1/medicines/administrations', {
        medicine_id: form.medicine_id,
        entity_type: form.entity_type,
        entity_id: form.entity_id || form.entity_label,
        admin_date: form.admin_date,
        admin_time: form.admin_time,
        quantity_used: Number(form.quantity_used),
        notes: form.notes || undefined,
      });
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to record administration');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white dark:bg-gray-900 rounded-xl shadow-xl w-full max-w-md">
        <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2">
            <Stethoscope className="w-5 h-5 text-[#176B4A]" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Record Administration</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && <p className="text-sm text-red-600 bg-red-50 dark:bg-red-900/20 p-3 rounded-lg">{error}</p>}

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Medicine <span className="text-red-500">*</span></label>
            <select
              required
              className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#176B4A] outline-none"
              value={form.medicine_id}
              onChange={e => setForm(f => ({ ...f, medicine_id: e.target.value }))}
            >
              <option value="">Select medicine…</option>
              {meds.map((m: any) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Entity Type</label>
              <select
                className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#176B4A] outline-none"
                value={form.entity_type}
                onChange={e => setForm(f => ({ ...f, entity_type: e.target.value }))}
                disabled={!!cowId}
              >
                <option value="cow">Cow</option>
                <option value="calf">Calf</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {cowId ? 'Cow' : 'Animal Name / ID'}
              </label>
              <input
                className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#176B4A] outline-none disabled:bg-gray-50 dark:disabled:bg-gray-800"
                value={cowId ? (cowName ?? cowId) : form.entity_label}
                onChange={e => setForm(f => ({ ...f, entity_label: e.target.value, entity_id: e.target.value }))}
                placeholder="Name or ID"
                disabled={!!cowId}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Admin Date</label>
              <input
                type="date"
                className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#176B4A] outline-none"
                value={form.admin_date}
                onChange={e => setForm(f => ({ ...f, admin_date: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Admin Time</label>
              <input
                type="time"
                className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#176B4A] outline-none"
                value={form.admin_time}
                onChange={e => setForm(f => ({ ...f, admin_time: e.target.value }))}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Quantity Used <span className="text-red-500">*</span></label>
            <input
              type="number"
              min="0.01"
              step="0.01"
              required
              className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#176B4A] outline-none"
              value={form.quantity_used}
              onChange={e => setForm(f => ({ ...f, quantity_used: e.target.value }))}
              placeholder="Amount given"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Notes</label>
            <textarea
              rows={2}
              className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#176B4A] outline-none resize-none"
              value={form.notes}
              onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
              placeholder="Observations, route of admin, etc."
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors">
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 text-sm font-medium bg-[#176B4A] hover:bg-green-700 disabled:opacity-50 text-white rounded-lg transition-colors"
            >
              {loading ? 'Saving…' : 'Record'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
