'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { X, Baby, Loader2 } from 'lucide-react';
import { api } from '@/lib/api/client';
import { cn } from '@/lib/utils';

interface AddCalfModalProps {
  motherId?: string;
  motherName?: string;
  onClose: () => void;
}

interface CalfFormData {
  calf_id: string;
  name: string;
  mother_id: string;
  birth_date: string;
  birth_time: string;
  sex: 'male' | 'female' | '';
  breed: string;
  birth_weight: string;
  shed: string;
  notes: string;
}

const initialFormData: CalfFormData = {
  calf_id: '',
  name: '',
  mother_id: '',
  birth_date: '',
  birth_time: '',
  sex: '',
  breed: '',
  birth_weight: '',
  shed: '',
  notes: '',
};

export function AddCalfModal({ motherId, motherName, onClose }: AddCalfModalProps) {
  const qc = useQueryClient();
  const [formData, setFormData] = useState<CalfFormData>({
    ...initialFormData,
    mother_id: motherId ?? '',
  });
  const [error, setError] = useState<string | null>(null);

  // Load cow list only if no motherId pre-filled
  const { data: cowsData } = useQuery({
    queryKey: ['cows-list'],
    queryFn: () => api.get<any>('/api/v1/dairy/cows').then(d => Array.isArray(d) ? d : (d as any)?.data ?? []),
    enabled: !motherId,
  });
  const cowsList: any[] = cowsData ?? [];

  const mutation = useMutation({
    mutationFn: (data: CalfFormData) => {
      const payload: Record<string, unknown> = {
        calf_id: data.calf_id,
        mother_id: data.mother_id || motherId,
      };
      if (data.name) payload.name = data.name;
      if (data.birth_date) payload.birth_date = data.birth_date;
      if (data.birth_time) payload.birth_time = data.birth_time;
      if (data.sex) payload.sex = data.sex;
      if (data.breed) payload.breed = data.breed;
      if (data.birth_weight) payload.birth_weight = parseFloat(data.birth_weight);
      if (data.shed) payload.shed = data.shed;
      if (data.notes) payload.notes = data.notes;
      return api.post<any>('/api/v1/dairy/calves', payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['calves'] });
      qc.invalidateQueries({ queryKey: ['dairy-stats'] });
      if (motherId) qc.invalidateQueries({ queryKey: ['cow', motherId] });
      onClose();
    },
    onError: (err: Error) => {
      setError(err.message || 'Failed to add calf');
    },
  });

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
    setError(null);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!formData.calf_id.trim()) { setError('Calf ID is required'); return; }
    if (!formData.birth_date) { setError('Birth Date is required'); return; }
    if (!formData.mother_id && !motherId) { setError('Mother cow is required'); return; }
    mutation.mutate(formData);
  }

  const inputCls = 'w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#176B4A] focus:border-transparent';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div className="relative z-10 bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2">
            <Baby className="w-5 h-5 text-amber-500" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Register New Calf</h2>
            {motherName && (
              <span className="text-sm text-gray-400">— Mother: {motherName}</span>
            )}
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

            {/* Row 1: Calf ID + Name */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Calf ID <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="calf_id"
                  value={formData.calf_id}
                  onChange={handleChange}
                  placeholder="e.g. CLF-001"
                  className={inputCls}
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Name</label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="Optional name"
                  className={inputCls}
                />
              </div>
            </div>

            {/* Mother Cow */}
            {motherId ? (
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Mother Cow</label>
                <input
                  type="text"
                  value={motherName ?? motherId}
                  disabled
                  className={cn(inputCls, 'bg-gray-50 dark:bg-gray-800/50 cursor-not-allowed text-gray-500')}
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Mother Cow <span className="text-red-500">*</span>
                </label>
                <select
                  name="mother_id"
                  value={formData.mother_id}
                  onChange={handleChange}
                  className={inputCls}
                  required
                >
                  <option value="">Select mother cow…</option>
                  {cowsList.map((c: any) => (
                    <option key={c.id} value={c.id}>
                      {c.name ? `${c.name} (${c.cow_id})` : c.cow_id}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Row 3: Birth Date + Birth Time */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Birth Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  name="birth_date"
                  value={formData.birth_date}
                  onChange={handleChange}
                  className={inputCls}
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Birth Time</label>
                <input
                  type="time"
                  name="birth_time"
                  value={formData.birth_time}
                  onChange={handleChange}
                  className={inputCls}
                />
              </div>
            </div>

            {/* Row 4: Sex + Breed */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Sex</label>
                <select
                  name="sex"
                  value={formData.sex}
                  onChange={handleChange}
                  className={inputCls}
                >
                  <option value="">Select…</option>
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Breed</label>
                <input
                  type="text"
                  name="breed"
                  value={formData.breed}
                  onChange={handleChange}
                  placeholder="e.g. HF, Jersey"
                  className={inputCls}
                />
              </div>
            </div>

            {/* Row 5: Birth Weight + Shed */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Birth Weight (kg)</label>
                <input
                  type="number"
                  name="birth_weight"
                  value={formData.birth_weight}
                  onChange={handleChange}
                  placeholder="e.g. 28.5"
                  min="0"
                  step="0.1"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Shed</label>
                <input
                  type="text"
                  name="shed"
                  value={formData.shed}
                  onChange={handleChange}
                  placeholder="e.g. A"
                  className={inputCls}
                />
              </div>
            </div>

            {/* Notes */}
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Notes</label>
              <textarea
                name="notes"
                value={formData.notes}
                onChange={handleChange}
                placeholder="Any additional notes…"
                rows={3}
                className={cn(inputCls, 'resize-none')}
              />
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
                mutation.isPending ? 'bg-green-400 cursor-not-allowed' : 'bg-[#176B4A] hover:bg-green-700'
              )}
            >
              {mutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Registering…
                </>
              ) : (
                <>
                  <Baby className="w-4 h-4" />
                  Register Calf
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
