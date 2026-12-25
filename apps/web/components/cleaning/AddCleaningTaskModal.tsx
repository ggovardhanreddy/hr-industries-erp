'use client';

import { useState } from 'react';
import { api } from '@/lib/api/client';
import { X } from 'lucide-react';

const TASK_TYPES = ['shed_cleaning','milking_area','feed_area','water_trough','equipment','general'];
const RECURRENCES = ['daily','twice_daily','weekly','monthly','manual'];
const ENTITY_TYPES = ['shed','milking_area','farm','equipment'];

export function AddCleaningTaskModal({ onClose }: { onClose: () => void }) {
  const [form, setForm] = useState({
    title: '', task_type: 'shed_cleaning', entity_type: 'shed',
    entity_label: '', recurrence: 'daily', scheduled_time: '',
    assigned_worker: '', is_active: true,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const set = (k: string, v: any) => setForm(f => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) { setError('Title is required'); return; }
    setLoading(true); setError('');
    try {
      await api.post('/api/v1/cleaning/tasks', {
<<<<<<< HEAD
        title: form.title,
        task_type: form.task_type,
        entity_type: form.entity_type,
        entity_label: form.entity_label || null,
        recurrence: form.recurrence,
        scheduled_time: form.scheduled_time || null,
        assigned_worker: form.assigned_worker || null,
        is_active: form.is_active,
=======
        title: form.title, task_type: form.task_type,
        entity_type: form.entity_type, entity_label: form.entity_label || null,
        recurrence: form.recurrence, scheduled_time: form.scheduled_time || null,
        assigned_worker: form.assigned_worker || null, is_active: form.is_active,
>>>>>>> feature/journal-photos-eartag
      });
      onClose();
    } catch (err: any) {
      setError(err?.message ?? 'Failed to save');
    } finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md mx-4 p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold" style={{ color: '#142B45' }}>Add Cleaning Task</h2>
          <button onClick={onClose}><X className="w-5 h-5 text-gray-400" /></button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          {error && <p className="text-sm text-red-600 bg-red-50 p-2 rounded">{error}</p>}
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-medium text-gray-600 mb-1">Title *</label>
              <input value={form.title} onChange={e => set('title', e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2" placeholder="e.g. Morning Shed Cleaning" required />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Task Type</label>
              <select value={form.task_type} onChange={e => set('task_type', e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 capitalize">
                {TASK_TYPES.map(t => <option key={t} value={t}>{t.replace(/_/g,' ')}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Recurrence</label>
              <select value={form.recurrence} onChange={e => set('recurrence', e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 capitalize">
                {RECURRENCES.map(r => <option key={r} value={r}>{r.replace(/_/g,' ')}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Entity Type</label>
              <select value={form.entity_type} onChange={e => set('entity_type', e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 capitalize">
                {ENTITY_TYPES.map(t => <option key={t} value={t}>{t.replace(/_/g,' ')}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Entity Label</label>
              <input value={form.entity_label} onChange={e => set('entity_label', e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2" placeholder="e.g. Shed A" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Scheduled Time</label>
              <input type="time" value={form.scheduled_time} onChange={e => set('scheduled_time', e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Assigned Worker</label>
              <input value={form.assigned_worker} onChange={e => set('assigned_worker', e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2" placeholder="Worker name" />
            </div>
            <div className="col-span-2 flex items-center gap-2">
<<<<<<< HEAD
              <input type="checkbox" id="is_active" checked={form.is_active} onChange={e => set('is_active', e.target.checked)}
                className="w-4 h-4 rounded" />
=======
              <input type="checkbox" id="is_active" checked={form.is_active} onChange={e => set('is_active', e.target.checked)} className="w-4 h-4 rounded" />
>>>>>>> feature/journal-photos-eartag
              <label htmlFor="is_active" className="text-sm text-gray-600">Active (auto-schedule this task)</label>
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2 rounded-lg border text-sm font-medium text-gray-600 hover:bg-gray-50">Cancel</button>
            <button type="submit" disabled={loading}
              className="flex-1 px-4 py-2 rounded-lg text-white text-sm font-medium disabled:opacity-60"
              style={{ backgroundColor: '#176B4A' }}>
              {loading ? 'Saving...' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
