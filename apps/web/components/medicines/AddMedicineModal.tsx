'use client';

import { useEffect, useRef, useState } from 'react';
import { X, Pill, Camera, ImagePlus, ScanLine, Trash2, RefreshCw } from 'lucide-react';
import { api } from '@/lib/api/client';
import { uploadPhoto, validatePhoto, listPhotos, removePhoto } from '@/lib/api/upload';
import { AuthImage } from '@/components/shared/AuthImage';
import { DOSAGE_FORMS } from '@/lib/medicine-label';
import { LabelScanner, type ScanApply } from './LabelScanner';

interface Props {
  onClose: (saved?: boolean) => void;
  /** When set, the modal edits this medicine instead of creating one. */
  item?: any;
}

// Must match the CHECK lists in the D1 schema and the zod enums in workers/api/src/routes/medicines.ts
const CATEGORIES = ['antibiotic', 'antiparasitic', 'vaccine', 'vitamin', 'hormone', 'analgesic', 'supplement', 'disinfectant', 'dewormer', 'general', 'other'];
// 'bottle' is not offered: the database CHECK on medicine_items.unit does not allow it and changing that needs a table rebuild.
const UNITS = ['ml', 'litre', 'mg', 'g', 'kg', 'tablet', 'capsule', 'vial', 'tube', 'sachet', 'dose', 'strip'];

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
    precautions: str(item?.precautions),
    instructions: str(item?.instructions),
    opening_stock: '',
  });
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [scanFile, setScanFile] = useState<File | null>(null);
  const [currentUrl, setCurrentUrl] = useState<string | null>(item?.photo_url ?? null);
  const formRef = useRef<HTMLFormElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const choosePhoto = (f: File | null | undefined) => {
    if (!f) return;
    const problem = validatePhoto(f);
    if (problem) { setError(problem); return; }
    setError(''); setPhoto(f);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(URL.createObjectURL(f)); // local preview only; nothing is stored until Save
  };
  const clearChosen = () => { setPhoto(null); if (preview) URL.revokeObjectURL(preview); setPreview(null); if (uploadRef.current) uploadRef.current.value = ''; if (cameraRef.current) cameraRef.current.value = ''; };
  const removeCurrent = async () => {
    if (!editing || !window.confirm('Remove this photo from the medicine? The medicine and its stock history are kept.')) return;
    try {
      const all = await listPhotos('medicine', item.id);
      const primary = all.find(p => p.is_primary && !p.archived_at) ?? all.find(p => !p.archived_at);
      if (primary) await removePhoto(primary.id);
      setCurrentUrl(null);
    } catch (e: any) { setError(e.message || 'Could not remove the photo'); }
  };
  const applyScan = (v: ScanApply) => setForm(f => ({
    ...f,
    name: v.name || f.name, brand_name: v.brand_name || f.brand_name, generic_name: v.generic_name || f.generic_name,
    strength: v.strength || f.strength, dosage_form: v.dosage_form || f.dosage_form, category: v.category || f.category,
    manufacturer: v.manufacturer || f.manufacturer, description: v.description || f.description,
  }));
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
        precautions: text(form.precautions),
        instructions: text(form.instructions),
      };
      if (editing) {
        await api.patch(`/api/v1/medicines/items/${item.id}`, payload);
        if (photo) {
          try { await uploadPhoto('medicine', item.id, photo); }
          catch (upErr: any) { setError(`Details saved, but the new photo failed: ${upErr.message}`); setLoading(false); return; }
        }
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
      onClose(true);
    } catch (err: any) {
      setError(err.message || 'Failed to save medicine');
    } finally {
      setLoading(false);
    }
  };

  const dosageOptions = form.dosage_form && !DOSAGE_FORMS.includes(form.dosage_form) ? [...DOSAGE_FORMS, form.dosage_form] : DOSAGE_FORMS;
  const Section = ({ t, children }: { t: string; children: React.ReactNode }) => (
    <fieldset className="space-y-3"><legend className="text-xs font-semibold uppercase tracking-wide text-[#176B4A] mb-2">{t}</legend>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">{children}</div></fieldset>
  );
  const shown = preview ?? currentUrl;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white dark:bg-gray-900 rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2">
            <Pill className="w-5 h-5 text-[#176B4A]" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{editing ? 'Edit Medicine' : 'Add Medicine'}</h2>
          </div>
          <button onClick={() => onClose()} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors" aria-label="Close">
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>
        <form ref={formRef} onSubmit={handleSubmit} className="p-5 space-y-6">
          {error && <p className="text-sm text-red-600 bg-red-50 dark:bg-red-900/20 p-3 rounded-lg">{error}</p>}

          <fieldset className="space-y-3">
            <legend className="text-xs font-semibold uppercase tracking-wide text-[#176B4A] mb-2">D. Photo</legend>
            <div className="flex gap-4 items-start">
              <div className="w-28 h-28 rounded-xl bg-gray-100 dark:bg-gray-800 overflow-hidden flex items-center justify-center flex-shrink-0">
                {preview ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={preview} alt="New photo preview" className="w-full h-full object-cover" />
                  : currentUrl ? <AuthImage src={currentUrl} alt={form.name} className="w-full h-full object-cover" fallback={<Pill className="w-8 h-8 text-gray-300" />} />
                  : <div className="text-center text-gray-400"><Pill className="w-8 h-8 mx-auto" /><span className="text-[11px]">No photo</span></div>}
              </div>
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => uploadRef.current?.click()} className="inline-flex items-center gap-1.5 px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800">
                    {shown ? <RefreshCw className="w-4 h-4" /> : <ImagePlus className="w-4 h-4" />}{shown ? 'Replace photo' : 'Upload photo'}
                  </button>
                  <button type="button" onClick={() => cameraRef.current?.click()} className="inline-flex items-center gap-1.5 px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800"><Camera className="w-4 h-4" />Take photo</button>
                  <button type="button" disabled={!photo} onClick={() => photo && setScanFile(photo)} title={photo ? '' : 'Choose or take a photo first'}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-sm bg-[#176B4A] text-white rounded-lg disabled:opacity-40"><ScanLine className="w-4 h-4" />Scan Medicine Label</button>
                  {photo && <button type="button" onClick={clearChosen} className="inline-flex items-center gap-1.5 px-3 py-2 text-sm text-gray-600 rounded-lg hover:bg-gray-100"><X className="w-4 h-4" />Discard new photo</button>}
                  {editing && currentUrl && !photo && <button type="button" onClick={removeCurrent} className="inline-flex items-center gap-1.5 px-3 py-2 text-sm text-red-600 rounded-lg hover:bg-red-50"><Trash2 className="w-4 h-4" />Remove photo</button>}
                </div>
                <p className="text-xs text-gray-400">JPG, PNG or WebP, up to 5 MB. Stored privately. The preview is only saved when you press Save.</p>
                <input ref={uploadRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e => choosePhoto(e.target.files?.[0])} />
                <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={e => choosePhoto(e.target.files?.[0])} />
              </div>
            </div>
          </fieldset>

          <Section t="A. Basic information">
            <div className="sm:col-span-2">
              <label className={labelCls}>Medicine name <span className="text-red-500">*</span></label>
              <input className={inputCls} value={form.name} onChange={set('name')} placeholder="e.g. Oxytetracycline" required />
            </div>
            <div><label className={labelCls}>Generic name</label><input className={inputCls} value={form.generic_name} onChange={set('generic_name')} /></div>
            <div><label className={labelCls}>Brand name</label><input className={inputCls} value={form.brand_name} onChange={set('brand_name')} /></div>
            <div>
              <label className={labelCls}>Category</label>
              <select className={inputCls} value={form.category} onChange={set('category')}>
                {CATEGORIES.map(c => <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Dosage form</label>
              <select className={inputCls} value={form.dosage_form} onChange={set('dosage_form')}>
                <option value="">Not specified</option>
                {dosageOptions.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div><label className={labelCls}>Strength</label><input className={inputCls} value={form.strength} onChange={set('strength')} placeholder="e.g. 200 mg/ml" /></div>
            <div><label className={labelCls}>Manufacturer</label><input className={inputCls} value={form.manufacturer} onChange={set('manufacturer')} /></div>
            <div><label className={labelCls}>Type</label><input className={inputCls} value={form.medicine_type} onChange={set('medicine_type')} placeholder="e.g. Injectable" /></div>
          </Section>

          <Section t="B. Stock">
            <div>
              <label className={labelCls}>Stock unit</label>
              <select className={inputCls} value={form.unit} onChange={set('unit')}>{UNITS.map(u => <option key={u} value={u}>{u}</option>)}</select>
            </div>
            {!editing && (
              <div><label className={labelCls}>Opening stock</label>
                <input type="number" min="0" className={inputCls} value={form.opening_stock} onChange={set('opening_stock')} placeholder="Recorded as an opening batch" /></div>
            )}
            <div><label className={labelCls}>Reorder level</label><input type="number" min="0" className={inputCls} value={form.reorder_level} onChange={set('reorder_level')} placeholder="0" /></div>
            <div><label className={labelCls}>Target stock</label><input type="number" min="0" className={inputCls} value={form.target_stock} onChange={set('target_stock')} /></div>
            <div><label className={labelCls}>Storage location</label><input className={inputCls} value={form.storage_location} onChange={set('storage_location')} placeholder="e.g. Cabinet B, shelf 2" /></div>
            <div><label className={labelCls}>Storage conditions</label><input className={inputCls} value={form.storage_info} onChange={set('storage_info')} placeholder="e.g. Refrigerate at 2–8°C" /></div>
          </Section>

          <Section t="C. Clinical information">
            <div><label className={labelCls}>Administration method</label><input className={inputCls} value={form.administration_method} onChange={set('administration_method')} placeholder="IM, oral, topical…" /></div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                <input type="checkbox" checked={form.requires_prescription} onChange={e => setForm(f => ({ ...f, requires_prescription: e.target.checked }))} />Requires prescription
              </label>
            </div>
            <div><label className={labelCls}>Milk withdrawal (days)</label><input type="number" min="0" step="1" className={inputCls} value={form.withdrawal_milk_days} onChange={set('withdrawal_milk_days')} /></div>
            <div><label className={labelCls}>Meat withdrawal (days)</label><input type="number" min="0" step="1" className={inputCls} value={form.withdrawal_meat_days} onChange={set('withdrawal_meat_days')} /></div>
            <div className="sm:col-span-2"><label className={labelCls}>Precautions</label><textarea rows={2} className={`${inputCls} resize-none`} value={form.precautions} onChange={set('precautions')} /></div>
            <div className="sm:col-span-2"><label className={labelCls}>Instructions</label><textarea rows={2} className={`${inputCls} resize-none`} value={form.instructions} onChange={set('instructions')} /></div>
            <div className="sm:col-span-2"><label className={labelCls}>Description</label><textarea rows={2} className={`${inputCls} resize-none`} value={form.description} onChange={set('description')} /></div>
            <div className="sm:col-span-2"><label className={labelCls}>Notes</label><textarea rows={2} className={`${inputCls} resize-none`} value={form.notes} onChange={set('notes')} /></div>
          </Section>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => onClose()} className="px-4 py-2 text-sm text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors">Cancel</button>
            <button type="submit" disabled={loading}
              className="px-5 py-2 text-sm font-medium bg-[#176B4A] hover:bg-green-700 disabled:opacity-50 text-white rounded-lg transition-colors">
              {loading ? 'Saving…' : editing ? 'Save Changes' : 'Add Medicine'}
            </button>
          </div>
        </form>
      </div>
      {scanFile && (
        <LabelScanner file={scanFile}
          onCancel={() => setScanFile(null)}
          onRescan={() => { setScanFile(null); uploadRef.current?.click(); }}
          onApply={v => { applyScan(v); setScanFile(null); }}
          onSaveNow={v => { applyScan(v); setScanFile(null); setTimeout(() => formRef.current?.requestSubmit(), 60); }} />
      )}
    </div>
  );
}
