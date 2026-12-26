'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X, PlusCircle, Loader2 } from 'lucide-react';
import { api } from '@/lib/api/client';
import { cn } from '@/lib/utils';
import { uploadPhoto, validatePhoto } from '@/lib/api/upload';

interface AddCowModalProps {
  onClose: () => void;
}

interface CowFormData {
  cow_id: string;
  ear_tag: string;
  name: string;
  breed: string;
  birth_date: string;
  purchase_date: string;
  purchase_price: string;
  shed: string;
  section: string;
  lactation_no: string;
  status: 'active' | 'dry' | 'pregnant';
  notes: string;
}

const initialFormData: CowFormData = {
  cow_id: '',
  ear_tag: '',
  name: '',
  breed: '',
  birth_date: '',
  purchase_date: '',
  purchase_price: '',
  shed: '',
  section: '',
  lactation_no: '',
  status: 'active',
  notes: '',
};

export function AddCowModal({ onClose }: AddCowModalProps) {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState<CowFormData>(initialFormData);
  const [error, setError] = useState<string | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);

  const mutation = useMutation({
    mutationFn: async (data: CowFormData) => {
      const payload: Record<string, unknown> = {
        cow_id: data.cow_id,
        status: data.status,
      };
      if (data.ear_tag) payload.ear_tag = data.ear_tag;
      if (data.name) payload.name = data.name;
      if (data.breed) payload.breed = data.breed;
      if (data.birth_date) payload.birth_date = data.birth_date;
      if (data.purchase_date) payload.purchase_date = data.purchase_date;
      if (data.purchase_price) payload.purchase_price = parseFloat(data.purchase_price);
      if (data.shed) payload.shed = data.shed;
      if (data.section) payload.section = data.section;
      if (data.lactation_no) payload.lactation_no = parseInt(data.lactation_no, 10);
      if (data.notes) payload.notes = data.notes;
      const res = await api.post<any>('/api/v1/dairy/cows', payload);
      let photoError: string | null = null;
      const newId = res?.data?.id ?? res?.id;
      if (photo && newId) {
        try { await uploadPhoto('cow', newId, photo); }
        catch (e: any) { photoError = e?.message || 'Photo upload failed'; }
      }
      return { res, photoError };
    },
    onSuccess: ({ photoError }) => {
      queryClient.invalidateQueries({ queryKey: ['recent-cows'] });
      queryClient.invalidateQueries({ queryKey: ['dairy-stats'] });
      queryClient.invalidateQueries({ queryKey: ['cows'] });
      if (photoError) {
        // The cow exists; keep the dialog open so the problem is visible instead of silent.
        setError(`Cow saved, but the photo failed: ${photoError}. Add it from the cow's page.`);
        setPhoto(null);
        return;
      }
      onClose();
    },
    onError: (err: Error) => {
      setError(err.message || 'Failed to add cow');
    },
  });

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setError(null);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!formData.cow_id.trim()) {
      setError('Cow ID is required');
      return;
    }
    mutation.mutate(formData);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative z-10 bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2">
            <span className="text-xl">🐄</span>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Register New Cow</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="overflow-y-auto flex-1 px-6 py-4 space-y-4">
            {/* Row 1: Cow ID + Ear Tag */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Cow ID <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="cow_id"
                  value={formData.cow_id}
                  onChange={handleChange}
                  placeholder="e.g. COW-001"
                  className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Ear Tag
                </label>
                <input
                  type="text"
                  name="ear_tag"
                  value={formData.ear_tag}
                  onChange={handleChange}
                  placeholder="e.g. ET-123"
                  className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                />
              </div>
            </div>

            {/* Row 2: Name + Breed */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Name
                </label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="e.g. Ganga"
                  className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Breed
                </label>
                <input
                  type="text"
                  name="breed"
                  value={formData.breed}
                  onChange={handleChange}
                  placeholder="e.g. HF, Jersey, Sahiwal"
                  className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                />
              </div>
            </div>

            {/* Row 3: Birth Date + Purchase Date */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Birth Date
                </label>
                <input
                  type="date"
                  name="birth_date"
                  value={formData.birth_date}
                  onChange={handleChange}
                  className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Purchase Date
                </label>
                <input
                  type="date"
                  name="purchase_date"
                  value={formData.purchase_date}
                  onChange={handleChange}
                  className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                />
              </div>
            </div>

            {/* Row 4: Purchase Price + Lactation No */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Purchase Price (₹)
                </label>
                <input
                  type="number"
                  name="purchase_price"
                  value={formData.purchase_price}
                  onChange={handleChange}
                  placeholder="e.g. 55000"
                  min="0"
                  step="100"
                  className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Lactation No.
                </label>
                <input
                  type="number"
                  name="lactation_no"
                  value={formData.lactation_no}
                  onChange={handleChange}
                  placeholder="e.g. 1"
                  min="0"
                  className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                />
              </div>
            </div>

            {/* Row 5: Shed + Section + Status */}
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Shed
                </label>
                <input
                  type="text"
                  name="shed"
                  value={formData.shed}
                  onChange={handleChange}
                  placeholder="e.g. A"
                  className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Section
                </label>
                <input
                  type="text"
                  name="section"
                  value={formData.section}
                  onChange={handleChange}
                  placeholder="e.g. 1"
                  className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Status
                </label>
                <select
                  name="status"
                  value={formData.status}
                  onChange={handleChange}
                  className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                >
                  <option value="active">Active</option>
                  <option value="dry">Dry</option>
                  <option value="pregnant">Pregnant</option>
                </select>
              </div>
            </div>

            {/* Notes */}
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Notes
              </label>
              <textarea
                name="notes"
                value={formData.notes}
                onChange={handleChange}
                placeholder="Any additional notes..."
                rows={3}
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent resize-none"
              />
            </div>

            {/* Photo */}
            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Photo (optional)</label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  if (!f) { setPhoto(null); return; }
                  const problem = validatePhoto(f);
                  if (problem) { setError(problem); e.target.value = ''; setPhoto(null); return; }
                  setError(null); setPhoto(f);
                }}
                className="text-sm"
              />
              <p className="text-[11px] text-gray-400 mt-1">JPEG, PNG or WebP, up to 5 MB. Stored privately.</p>
            </div>

            {/* Error */}
            {error && (
              <div className="px-3 py-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                <p className="text-xs text-red-700 dark:text-red-400">{error}</p>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 dark:border-gray-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-600 dark:text-gray-400 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={mutation.isPending}
              className={cn(
                'flex items-center gap-2 px-4 py-2 text-sm font-medium text-white rounded-lg transition-colors',
                mutation.isPending
                  ? 'bg-green-400 cursor-not-allowed'
                  : 'bg-[#176B4A] hover:bg-green-700'
              )}
            >
              {mutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Registering…
                </>
              ) : (
                <>
                  <PlusCircle className="w-4 h-4" />
                  Register Cow
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
