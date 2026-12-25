'use client';

import { useState } from 'react';
import { api } from '@/lib/api/client';
import { X } from 'lucide-react';

const SOURCE_TYPES = ['cow','calf','bull','shed','area'];
const UNITS = ['kg','tonne','cart'];
const PROCESSING = ['fresh','composting','biogas','dried','raw'];

export function RecordCollectionModal({ onClose }: { onClose: () => void }) {
  const now = new Date();
  const today = now.toISOString().split('T')[0];
  const timeNow = now.toTimeString().slice(0, 5);

  const [form, setForm] = useState({
    date: today, time: timeNow, source_type: 'shed', source_label: '',
    quantity: '', unit: 'kg', worker_name: '', storage_location: '',
    processing_type: 'fresh', notes: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.quantity || Number(form.quantity) <= 0) { setError('Quantity must be > 0'); return; }
    setLoading(true); setError('');
    try {
      await api.post('/api/v1/dung/collections', {
<<<<<<< HEAD
        date: form.date,
        time: form.time || null,
        source_type: form.source_type,
        source_label: form.source_label || null,
        quantity: Number(form.quantity),
        unit: form.unit,
        worker_name: form.worker_name || null,
        storage_location: form.storage_location || null,
        processing_type: form.processing_type,
        notes: form.notes || null,
=======
        date: form.date, time: form.time || null,
        source_type: form.source_type, source_label: form.source_label || null,
        quantity: Number(form.quantity), unit: form.unit,
        worker_name: form.worker_name || null, storage_location: form.storage_location || null,
        processing_type: form.processing_type, notes: form.notes || null,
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
          <h2 className="text-lg font-bold" style={{ color: '#142B45' }}>Record Collection</h2>
          <button onClick={onClose}><X className="w-5 h-5 text-gray-400" /></button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          {error && <p className="text-sm text-red-600 bg-red-50 p-2 rounded">{error}</p>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Date</label>
              <input type="date" value={form.date} onChange={e => set('date', e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Time</label>
              <input type="time" value={form.time} onChange={e => set('time', e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Source Type</label>
              <select value={form.source_type} onChange={e => set('source_type', e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 capitalize">
                {SOURCE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Source Label</label>
              <input value={form.source_label} onChange={e => set('source_label', e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2" placeholder="e.g. Shed A or HR001" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Quantity *</label>
              <input type="number" min="0.01" step="0.01" value={form.quantity} onChange={e => set('quantity', e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2" required />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Unit</label>
              <select value={form.unit} onChange={e => set('unit', e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2">
                {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Worker Name</label>
              <input value={form.worker_name} onChange={e => set('worker_name', e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Storage Location</label>
              <input value={form.storage_location} onChange={e => set('storage_location', e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2" placeholder="e.g. Pit 1" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Processing Type</label>
              <select value={form.processing_type} onChange={e => set('processing_type', e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 capitalize">
                {PROCESSING.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-gray-600 mb-1">Notes</label>
              <textarea value={form.notes} onChange={e => set('notes', e.target.value)} rows={2}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 resize-none" />
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2 rounded-lg border text-sm font-medium text-gray-600 hover:bg-gray-50">Cancel</button>
            <button type="submit" disabled={loading}
              className="flex-1 px-4 py-2 rounded-lg text-white text-sm font-medium disabled:opacity-60"
              style={{ backgroundColor: '#176B4A' }}>
<<<<<<< HEAD
              {loading ? 'Saving…' : 'Record Collection'}
=======
              {loading ? 'Saving...' : 'Record Collection'}
>>>>>>> feature/journal-photos-eartag
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
