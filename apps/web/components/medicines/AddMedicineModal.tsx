'use client';

import { useState } from 'react';
import { X, Pill, Camera } from 'lucide-react';
import { api } from '@/lib/api/client';
import { uploadPhoto, validatePhoto } from '@/lib/api/upload';
import { PhotoDialog } from '@/components/shared/PhotoDialog';

interface Props {
  onClose: () => void;
  /** When set, the modal edits this medicine instead of creating one. */
  item?: any;
}

// Must match the CHECK lists in the D1 schema and the zod enums in workers/api/src/routes/medicines.ts
const CATEGORIES = ['antibiotic', 'antiparasitic', 'vaccine', 'vitamin', 'hormone', 'analgesic', 'supplement', 'disinfectant', 'dewormer', 'general', 'other'];
const UNITS = ['ml', 'mg', 'g', 'kg', 'tablet', 'capsule', 'sachet', 'vial', 'tube', 'litre', 'dose', 'strip'];

const inputCls = 'w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#176B4A] outline-none';
const labelCls = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1';

const str = (v: any) => (v === null || v === undefined ? '' : String(v));

export function AddMedicineModal({ onClose, item }: Props) {
  const editing = !!item;
  const [form, setForm] = useState({
    name: str(item?.name),
    generic_name: str(item?.generic_name),
    brand_name: str(item?.brand_name),
    category: item?.category || 'general',
    medicine_type: str(item?.medicine_type),
    description: str(item?.description),
    unit: item?.unit || 'ml',
    manufacturer: str(item?.manufacturer),
    dosage_form: str(item?.dosage_form),
    strength: str(item?.strength),
    administration_method: str(item?.administration_method),
    requires_prescription: !!item?.requires_prescription,
    withdrawal_milk_days: str(item?.withdrawal_milk_days),
    withdrawal_meat_days: str(item?.withdrawal_meat_days),
    reorder_level: str(item?.reorder_level),
    target_stock: str(item?.target_stock),
    storage_info: str(item?.storage_info),
    storage_location: str(item?.storage_location),
    notes: str(item?.notes),
    opening_stock: '',
  });
  const [photo, setPhoto] = useState<File | null>(null);
  const [showPhoto, setShowPhoto] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }));

  const num = (v: string) => (v.trim() === '' ? undefined : Number(v));
  const numOrNull = (v: string) => (v.trim() === '' ? null : Number(v));
  const text = (v: string) => (v.trim() === '' ? undefined : v.trim());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) { setError('Medicine name is required'); return; }
    for (const k of ['reorder_level', 'target_stock', 'withdrawal_milk_days', 'withdrawal_meat_days', 'opening_stock'] as const) {
      const v = form[k];
      if (v.trim() !== '' && (Number.isNaN(Number(v)) || Number(v) < 0)) { setError('Numbers must be zero or more'); return; }
    }
    setLoading(true);
    setError('');
    try {
      const payload: Record<string, unknown> = {
        name: form.name.trim(),
        generic_name: text(form.generic_name),
        brand_name: text(form.brand_name),
        category: form.category,
        medicine_type: text(form.medicine_type),
        description: text(form.description),
        unit: form.unit,
        manufacturer: text(form.manufacturer),
        dosage_form: text(form.dosage_form),
        strength: text(form.strength),
        administration_method: text(form.administration_method),
        requires_prescription: form.requires_prescription,
        withdrawal_milk_days: numOrNull(form.withdrawal_milk_days),
        withdrawal_meat_days: numOrNull(form.withdrawal_meat_days),
        reorder_level: num(form.reorder_level),
        target_stock: numOrNull(form.target_stock),
        storage_info: text(form.storage_info),
        storage_location: text(form.storage_location),
        notes: text(form.notes),
      };
      if (editing) {
        await api.patch(`/api/v1/medicines/items/${item.id}`, payload);
        // photo for an existing item is handled by PhotoDialog; nothing more to do here
      } else {
        const opening = num(form.opening_stock);
        if (opening) payload.opening_stock = opening;
        const res: any = await api.post('/api/v1/medicines/items', payload);
        const newId = res?.data?.id ?? res?.id;
        if (photo && newId) {
          try {
            await uploadPhoto('medicine', newId, photo);
          } catch (upErr: any) {
            // The medicine itself is saved; report the photo problem instead of hiding it.
            setError(`Medicine saved, but the photo failed: ${upErr.message}. You can add it from the Edit screen.`);
            setLoading(false);
            return;
          }
        }
      }
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save medicine');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white dark:bg-gray-900 rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2">
            <Pill className="w-5 h-5 text-[#176B4A]" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{editing ? 'Edit Medicine' : 'Add Medicine'}</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors" aria-label="Close">
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && <p className="text-sm text-red-600 bg-red-50 dark:bg-red-900/20 p-3 rounded-lg">{error}</p>}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className={labelCls}>Name <span className="text-red-500">*</span></label>
              <input className={inputCls} value={form.name} onChange={set('name')} placeholder="e.g. Oxytetracycline" required />
            </div>
            <div>
              <label className={labelCls}>Generic name</label>
              <input className={inputCls} value={form.generic_name} onChange={set('generic_name')} />
            </div>
            <div>
              <label className={labelCls}>Brand name</label>
              <input className={inputCls} value={form.brand_name} onChange={set('brand_name')} />
            </div>
            <div>
              <label className={labelCls}>Category</label>
              <select className={inputCls} value={form.category} onChange={set('category')}>
                {CATEGORIES.map(c => <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Type</label>
              <input className={inputCls} value={form.medicine_type} onChange={set('medicine_type')} placeholder="e.g. Injectable" />
            </div>
            <div>
              <label className={labelCls}>Unit</label>
              <select className={inputCls} value={form.unit} onChange={set('unit')}>
                {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Manufacturer</label>
              <input className={inputCls} value={form.manufacturer} onChange={set('manufacturer')} />
            </div>
            <div>
              <label className={labelCls}>Dosage form</label>
              <input className={inputCls} value={form.dosage_form} onChange={set('dosage_form')} placeholder="Tablet, solution, bolus…" />
            </div>
            <div>
              <label className={labelCls}>Strength</label>
              <input className={inputCls} value={form.strength} onChange={set('strength')} placeholder="e.g. 200 mg/ml" />
            </div>
            <div>
              <label className={labelCls}>Administration method</label>
              <input className={inputCls} value={form.administration_method} onChange={set('administration_method')} placeholder="IM, oral, topical…" />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                <input type="checkbox" checked={form.requires_prescription}
                  onChange={e => setForm(f => ({ ...f, requires_prescription: e.target.checked }))} />
                Requires prescription
              </label>
            </div>
            <div>
              <label className={labelCls}>Milk withdrawal (days)</label>
              <input type="number" min="0" step="1" className={inputCls} value={form.withdrawal_milk_days} onChange={set('withdrawal_milk_days')} />
            </div>
            <div>
              <label className={labelCls}>Meat withdrawal (days)</label>
              <input type="number" min="0" step="1" className={inputCls} value={form.withdrawal_meat_days} onChange={set('withdrawal_meat_days')} />
            </div>
            <div>
              <label className={labelCls}>Reorder level</label>
              <input type="number" min="0" className={inputCls} value={form.reorder_level} onChange={set('reorder_level')} placeholder="0" />
            </div>
            <div>
              <label className={labelCls}>Target stock</label>
              <input type="number" min="0" className={inputCls} value={form.target_stock} onChange={set('target_stock')} />
            </div>
            <div>
              <label className={labelCls}>Storage conditions</label>
              <input className={inputCls} value={form.storage_info} onChange={set('storage_info')} placeholder="e.g. Refrigerate at 2–8°C" />
            </div>
            <div>
              <label className={labelCls}>Storage location</label>
              <input className={inputCls} value={form.storage_location} onChange={set('storage_location')} placeholder="e.g. Cabinet B, shelf 2" />
            </div>
            {!editing && (
              <div>
                <label className={labelCls}>Opening stock</label>
                <input type="number" min="0" className={inputCls} value={form.opening_stock} onChange={set('opening_stock')} placeholder="Recorded as an opening batch" />
              </div>
            )}
            <div className="sm:col-span-2">
              <label className={labelCls}>Description</label>
              <textarea rows={2} className={`${inputCls} resize-none`} value={form.description} onChange={set('description')} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Notes</label>
              <textarea rows={2} className={`${inputCls} resize-none`} value={form.notes} onChange={set('notes')} />
            </div>
          </div>

          <div>
            <label className={labelCls}>Photo</label>
            {editing ? (
              <button type="button" onClick={() => setShowPhoto(true)}
                className="inline-flex items-center gap-2 px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800">
                <Camera className="w-4 h-4" /> Add / change photo
              </button>
            ) : (
              <div>
                <input type="file" accept="image/jpeg,image/png,image/webp"
                  onChange={e => {
                    const f = e.target.files?.[0] ?? null;
                    if (!f) { setPhoto(null); return; }
                    const problem = validatePhoto(f);
                    if (problem) { setError(problem); e.target.value = ''; setPhoto(null); return; }
                    setError(''); setPhoto(f);
                  }}
                  className="text-sm" />
                <p className="text-xs text-gray-400 mt-1">JPEG, PNG or WebP, up to 5 MB. Stored privately.</p>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors">
              Cancel
            </button>
            <button type="submit" disabled={loading}
              className="px-5 py-2 text-sm font-medium bg-[#176B4A] hover:bg-green-700 disabled:opacity-50 text-white rounded-lg transition-colors">
              {loading ? 'Saving…' : editing ? 'Save Changes' : 'Add Medicine'}
            </button>
          </div>
        </form>
      </div>
      {showPhoto && editing && (
        <PhotoDialog entityType="medicine" entityId={item.id} title={item.name} currentUrl={item.photo_url}
          onChanged={() => { /* list refreshes when the modal closes */ }} onClose={() => setShowPhoto(false)} />
      )}
    </div>
  );
}
