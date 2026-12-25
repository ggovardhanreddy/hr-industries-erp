'use client';

import { useState } from 'react';
import { api } from '@/lib/api/client';
import { X } from 'lucide-react';

const TASK_TYPES = ['shed_cleaning','milking_area','feed_area','water_trough','equipment','general'];

export function LogCleaningModal({ onClose }: { onClose: () => void }) {
  const today = new Date().toISOString().split('T')[0];
  const [form, setForm] = useState({
    task_type: 'shed_cleaning', entity_label: '', date: today,
    scheduled_time: '', actual_start: '', actual_finish: '',
    worker_name: '', materials_used: '', notes: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));
  const derivedStatus = form.actual_finish ? 'completed' : form.actual_start ? 'in_progress' : 'pending';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.date) { setError('Date is required'); return; }
    setLoading(true); setError('');
    try {
      await api.post('/api/v1/cleaning/logs', {
<<<<<<< HEAD
        task_type: form.task_type,
        entity_label: form.entity_label || null,
        date: form.date,
        scheduled_time: form.scheduled_time || null,
        actual_start: form.actual_start || null,
        actual_finish: form.actual_finish || null,
        worker_name: form.worker_name || null,
        materials_used: form.materials_used || null,
        notes: form.notes || null,
        status: derivedStatus,
=======
        task_type: form.task_type, entity_label: form.entity_label || null,
        date: form.date, scheduled_time: form.scheduled_time || null,
        actual_start: form.actual_start || null, actual_finish: form.actual_finish || null,
        worker_name: form.worker_name || null, materials_used: form.materials_used || null,
        notes: form.notes || null, status: derivedStatus,
>>>>>>> feature/journal-photos-eartag
      });
      onClose();
    } catch (err: any) {
      setError(err?.message ?? 'Failed to save');
    } finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg mx-4 p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold" style={{ color: '#142B45' }}>Log Cleaning</h2>
          <button onClick={onClose}><X className="w-5 h-5 text-gray-400" /></button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          {error && <p className="text-sm text-red-600 bg-red-50 p-2 rounded">{error}</p>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Task Type</label>
              <select value={form.task_type} onChange={e => set('task_type', e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2">
                {TASK_TYPES.map(t => <option key={t} value={t}>{t.replace(/_/g,' ')}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Entity / Location</label>
              <input value={form.entity_label} onChange={e => set('entity_label', e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2" placeholder="e.g. Shed A" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Date *</label>
              <input type="date" value={form.date} onChange={e => set('date', e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2" required />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Scheduled Time</label>
              <input type="time" value={form.scheduled_time} onChange={e => set('scheduled_time', e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Actual Start</label>
              <input type="time" value={form.actual_start} onChange={e => set('actual_start', e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Actual Finish</label>
              <input type="time" value={form.actual_finish} onChange={e => set('actual_finish', e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Worker Name</label>
              <input value={form.worker_name} onChange={e => set('worker_name', e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Materials Used</label>
              <input value={form.materials_used} onChange={e => set('materials_used', e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2" placeholder="e.g. Disinfectant, Broom" />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-gray-600 mb-1">Notes</label>
              <textarea value={form.notes} onChange={e => set('notes', e.target.value)} rows={2}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 resize-none" />
            </div>
<<<<<<< HEAD
            <div className="col-span-2">
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <span>Auto-status:</span>
                <span className={`font-medium ${derivedStatus === 'completed' ? 'text-green-600' : derivedStatus === 'in_progress' ? 'text-blue-600' : 'text-amber-600'}`}>
                  {derivedStatus.replace(/_/g, ' ')}
                </span>
              </div>
=======
            <div className="col-span-2 text-xs text-gray-500">
              Auto-status: <span className={\`font-medium \${derivedStatus === 'completed' ? 'text-green-600' : derivedStatus === 'in_progress' ? 'text-blue-600' : 'text-amber-600'}\`}>
                {derivedStatus.replace(/_/g, ' ')}
              </span>
>>>>>>> feature/journal-photos-eartag
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2 rounded-lg border text-sm font-medium text-gray-600 hover:bg-gray-50">Cancel</button>
            <button type="submit" disabled={loading}
              className="flex-1 px-4 py-2 rounded-lg text-white text-sm font-medium disabled:opacity-60"
              style={{ backgroundColor: '#176B4A' }}>
              {loading ? 'Saving...' : 'Log Cleaning'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
