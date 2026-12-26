'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X, Loader2 } from 'lucide-react';
import { api } from '@/lib/api/client';

const inputCls = 'w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#176B4A] outline-none';

const STR = ['cow_id', 'name', 'ear_tag', 'breed', 'birth_date', 'purchase_date', 'section', 'notes'] as const;
const NUM = ['purchase_price', 'lactation_no'] as const;

export function EditCowModal({ cow, onClose }: { cow: Record<string, any>; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState<Record<string, string>>(() => {
    const o: Record<string, string> = {};
    for (const k of [...STR, ...NUM, 'status', 'gender']) o[k] = cow[k] == null ? '' : String(cow[k]);
    if (!o.gender) o.gender = 'female';
    return o;
  });
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => {
      const patch: Record<string, unknown> = {};
      for (const k of STR) {
        const before = cow[k] == null ? '' : String(cow[k]);
        if (f[k] !== before && !(k === 'cow_id' && !f[k].trim())) patch[k] = f[k];
      }
      for (const k of NUM) {
        const before = cow[k] == null ? '' : String(cow[k]);
        if (f[k] !== before && f[k] !== '') patch[k] = Number(f[k]);
      }
      if (f.status !== String(cow.status ?? '')) patch.status = f.status;
      if (f.gender !== String(cow.gender ?? 'female')) patch.gender = f.gender;
      if (Object.keys(patch).length === 0) throw new Error('Nothing was changed');
      return api.patch<any>(`/api/v1/dairy/cows/${cow.id}`, patch);
    },
    onSuccess: () => {
      for (const key of ['cow', 'cows', 'recent-cows', 'dairy-stats']) qc.invalidateQueries({ queryKey: [key] });
      qc.invalidateQueries({ queryKey: ['cow', cow.id] });
      onClose();
    },
    onError: (e: Error) => setError(e.message),
  });

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => { setF((p) => ({ ...p, [k]: e.target.value })); setError(null); };
  const L = ({ t, children }: { t: string; children: React.ReactNode }) => (
    <label className="block"><span className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t}</span>{children}</label>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white dark:bg-gray-900 rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-gray-800">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Edit {cow.name || cow.cow_id}</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"><X className="w-4 h-4" /></button>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); mutation.mutate(); }} className="p-5 space-y-4">
          {error && <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">{error}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <L t="Cow ID"><input className={inputCls} value={f.cow_id} onChange={set('cow_id')} required /></L>
            <L t="Name"><input className={inputCls} value={f.name} onChange={set('name')} /></L>
            <L t="Ear tag (change is kept in history)"><input className={inputCls} value={f.ear_tag} onChange={set('ear_tag')} /></L>
            <L t="Breed"><input className={inputCls} value={f.breed} onChange={set('breed')} /></L>
            <L t="Gender"><select className={inputCls} value={f.gender} onChange={set('gender')}><option value="female">Female</option><option value="male">Male</option></select></L>
            <L t="Status"><select className={inputCls} value={f.status} onChange={set('status')}>{['active', 'dry', 'pregnant', 'sold', 'dead'].map((s) => <option key={s} value={s}>{s}</option>)}</select></L>
            <L t="Birth date"><input type="date" className={inputCls} value={f.birth_date} onChange={set('birth_date')} /></L>
            <L t="Purchase date"><input type="date" className={inputCls} value={f.purchase_date} onChange={set('purchase_date')} /></L>
            <L t="Purchase price (₹)"><input type="number" min="0" step="0.01" className={inputCls} value={f.purchase_price} onChange={set('purchase_price')} /></L>
            <L t="Lactation no."><input type="number" min="0" className={inputCls} value={f.lactation_no} onChange={set('lactation_no')} /></L>
            <L t="Shed"><p className={inputCls + ' bg-gray-50 text-gray-500'}>Use “Transfer shed” in the register to change shed</p></L>
            <L t="Section"><input className={inputCls} value={f.section} onChange={set('section')} /></L>
          </div>
          <L t="Notes"><textarea rows={3} className={inputCls + ' resize-none'} value={f.notes} onChange={set('notes')} /></L>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">Cancel</button>
            <button type="submit" disabled={mutation.isPending} className="px-5 py-2 text-sm font-medium bg-[#176B4A] hover:bg-green-700 disabled:opacity-50 text-white rounded-lg flex items-center gap-2">
              {mutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />} Save changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
