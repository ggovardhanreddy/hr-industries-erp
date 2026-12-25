'use client';

import { useState } from 'react';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { X, Syringe, Plus, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://hrgroups-api.govardhan-reddy-g-94.workers.dev';

function getToken() {
  if (typeof document === 'undefined') return null;
  return document.cookie.match(/hrg_session=([^;]+)/)?.[1] ?? null;
}

async function apiCall<T>(path: string, options?: RequestInit): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) throw new Error((data as any).error || 'API error');
  return data as T;
}

const SCHEDULE_TYPES = [
  { key: 'one_time',     label: 'One Time',          defaultTimes: ['08:00'] },
  { key: 'daily',        label: 'Daily',              defaultTimes: ['08:00'] },
  { key: 'twice_daily',  label: 'Twice Daily',        defaultTimes: ['08:00', '20:00'] },
  { key: 'thrice_daily', label: 'Three Times Daily',  defaultTimes: ['08:00', '14:00', '20:00'] },
  { key: 'custom',       label: 'Custom',             defaultTimes: ['08:00'] },
];

const ROUTES = [
  { key: 'oral',       label: 'Oral' },
  { key: 'injection',  label: 'Injection' },
  { key: 'topical',    label: 'Topical' },
  { key: 'other',      label: 'Other' },
];

interface CreateScheduleModalProps {
  cowId?: string;
  prescriptionItemId?: string;
  onClose: () => void;
}

export function CreateScheduleModal({ cowId, prescriptionItemId, onClose }: CreateScheduleModalProps) {
  const qc = useQueryClient();

  const [entityType, setEntityType] = useState<'cow' | 'calf'>('cow');
  const [entityId, setEntityId] = useState(cowId ?? '');
  const [medicineId, setMedicineId] = useState('');
  const [scheduleType, setScheduleType] = useState('daily');
  const [times, setTimes] = useState<string[]>(['08:00']);
  const [doseAmount, setDoseAmount] = useState('');
  const [doseUnit, setDoseUnit] = useState('ml');
  const [route, setRoute] = useState('oral');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState('');
  const [totalDoses, setTotalDoses] = useState('');
  const [instructions, setInstructions] = useState('');
  const [saved, setSaved] = useState(false);

  // Load animals
  const { data: cowsData } = useQuery({
    queryKey: ['cows-list'],
    queryFn: () => apiCall<any>('/api/v1/dairy/cows?limit=200').then(d => Array.isArray(d) ? d : (d as any)?.data ?? []),
    enabled: !cowId,
  });
  const { data: calvesData } = useQuery({
    queryKey: ['calves-list'],
    queryFn: () => apiCall<any>('/api/v1/dairy/calves?limit=200').then(d => Array.isArray(d) ? d : (d as any)?.data ?? []),
    enabled: !cowId && entityType === 'calf',
  });
  const { data: medicinesData } = useQuery({
    queryKey: ['medicines-list'],
    queryFn: () => apiCall<any>('/api/v1/medicines?limit=200').then(d => Array.isArray(d) ? d : (d as any)?.data ?? []),
  });

  const cows = cowsData ?? [];
  const calves = calvesData ?? [];
  const medicines = medicinesData ?? [];

  const mutation = useMutation({
    mutationFn: (body: any) => apiCall('/api/v1/schedules', { method: 'POST', body: JSON.stringify(body) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['health-dashboard'] });
      qc.invalidateQueries({ queryKey: ['schedules', entityId] });
      setSaved(true);
      setTimeout(onClose, 1500);
    },
  });

  function handleScheduleTypeChange(key: string) {
    setScheduleType(key);
    const st = SCHEDULE_TYPES.find(s => s.key === key);
    if (st) setTimes([...st.defaultTimes]);
  }

  function addTime() {
    setTimes(t => [...t, '12:00']);
  }

  function removeTime(idx: number) {
    setTimes(t => t.filter((_, i) => i !== idx));
  }

  function updateTime(idx: number, val: string) {
    setTimes(t => t.map((v, i) => i === idx ? val : v));
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!entityId || !medicineId || !doseAmount || !startDate) return;
    mutation.mutate({
      entity_type: entityType,
      entity_id: entityId,
      medicine_id: medicineId,
      prescription_item_id: prescriptionItemId || undefined,
      schedule_type: scheduleType,
      times_of_day: times,
      dose_amount: parseFloat(doseAmount),
      dose_unit: doseUnit,
      route,
      start_date: startDate,
      end_date: endDate || undefined,
      total_doses: totalDoses ? parseInt(totalDoses) : undefined,
      instructions: instructions || undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">

        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-gray-800">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <Syringe className="w-5 h-5 text-[#176B4A]" />
            Create Medicine Schedule
          </h2>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-6">

          {/* 1. Animal */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">1. Animal</h3>
            {!cowId && (
              <div className="flex gap-2 mb-3">
                {(['cow', 'calf'] as const).map(et => (
                  <button
                    key={et}
                    type="button"
                    onClick={() => { setEntityType(et); setEntityId(''); }}
                    className={cn(
                      'flex-1 py-2 text-sm font-medium rounded-lg border-2 transition-colors',
                      entityType === et
                        ? 'border-[#176B4A] bg-green-50 text-[#176B4A]'
                        : 'border-gray-200 text-gray-500 hover:border-gray-300'
                    )}
                  >
                    {et === 'cow' ? '🐄 Cow' : '🐮 Calf'}
                  </button>
                ))}
              </div>
            )}
            {cowId ? (
              <div className="p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 text-sm font-medium text-gray-900 dark:text-white">
                🐄 {cows.find((c: any) => c.id === cowId)?.name ?? cowId}
              </div>
            ) : (
              <select
                value={entityId}
                onChange={e => setEntityId(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#176B4A]"
              >
                <option value="">Select {entityType}…</option>
                {(entityType === 'cow' ? cows : calves).map((a: any) => (
                  <option key={a.id} value={a.id}>
                    {a.name ?? a.cow_id ?? a.calf_id ?? a.id}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* 2. Medicine */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">2. Medicine</h3>
            <select
              value={medicineId}
              onChange={e => setMedicineId(e.target.value)}
              required
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#176B4A]"
            >
              <option value="">Select medicine…</option>
              {medicines.map((m: any) => (
                <option key={m.id} value={m.id}>{m.name ?? m.medicine_name}</option>
              ))}
            </select>
          </div>

          {/* 3. Schedule Type */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">3. Schedule Type</h3>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
              {SCHEDULE_TYPES.map(st => (
                <button
                  key={st.key}
                  type="button"
                  onClick={() => handleScheduleTypeChange(st.key)}
                  className={cn(
                    'py-2.5 px-2 text-xs font-medium rounded-xl border-2 transition-all',
                    scheduleType === st.key
                      ? 'border-[#176B4A] bg-green-50 text-[#176B4A]'
                      : 'border-gray-200 text-gray-600 hover:border-gray-300'
                  )}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          {/* 4. Times */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">4. Administration Times</h3>
            <div className="space-y-2">
              {times.map((t, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="time"
                    value={t}
                    onChange={e => updateTime(idx, e.target.value)}
                    className="flex-1 px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#176B4A]"
                  />
                  {times.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeTime(idx)}
                      className="p-2 rounded-lg text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
              {scheduleType === 'custom' && times.length < 4 && (
                <button
                  type="button"
                  onClick={addTime}
                  className="flex items-center gap-1.5 text-sm text-[#176B4A] hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" /> Add time
                </button>
              )}
            </div>
          </div>

          {/* 5. Dose */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">5. Dose</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-gray-500 mb-1 block">Amount</label>
                <input
                  type="number"
                  value={doseAmount}
                  onChange={e => setDoseAmount(e.target.value)}
                  placeholder="e.g. 10"
                  step="0.01"
                  min="0"
                  required
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#176B4A]"
                />
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1 block">Unit</label>
                <select
                  value={doseUnit}
                  onChange={e => setDoseUnit(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#176B4A]"
                >
                  {['ml', 'mg', 'g', 'tablets', 'capsules', 'sachets', 'bolus'].map(u => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* 6. Route */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">6. Route of Administration</h3>
            <div className="flex gap-2 flex-wrap">
              {ROUTES.map(r => (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => setRoute(r.key)}
                  className={cn(
                    'px-4 py-2 text-sm font-medium rounded-xl border-2 transition-all',
                    route === r.key
                      ? 'border-[#176B4A] bg-green-50 text-[#176B4A]'
                      : 'border-gray-200 text-gray-600 hover:border-gray-300'
                  )}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {/* 7. Dates */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">7. Dates & Duration</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="text-xs text-gray-500 mb-1 block">Start Date *</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={e => setStartDate(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#176B4A]"
                />
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1 block">End Date</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={e => setEndDate(e.target.value)}
                  min={startDate}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#176B4A]"
                />
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1 block">Total Doses</label>
                <input
                  type="number"
                  value={totalDoses}
                  onChange={e => setTotalDoses(e.target.value)}
                  placeholder="e.g. 14"
                  min="1"
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#176B4A]"
                />
              </div>
            </div>
          </div>

          {/* 8. Instructions */}
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Instructions (optional)</label>
            <textarea
              value={instructions}
              onChange={e => setInstructions(e.target.value)}
              placeholder="Special instructions as directed by the veterinarian…"
              rows={3}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#176B4A] resize-none"
            />
          </div>

          {/* Success */}
          {saved && (
            <div className="p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-700 rounded-lg text-sm text-green-700 dark:text-green-400 text-center">
              ✓ Medicine schedule created successfully
            </div>
          )}

          {/* Error */}
          {mutation.isError && (
            <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700 rounded-lg text-sm text-red-700 dark:text-red-400">
              {(mutation.error as Error)?.message ?? 'Failed to create schedule'}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 text-sm font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!entityId || !medicineId || !doseAmount || !startDate || mutation.isPending}
              className="flex-1 py-2.5 text-sm font-semibold text-white bg-[#176B4A] hover:bg-green-700 disabled:bg-green-300 rounded-xl transition-colors"
            >
              {mutation.isPending ? 'Creating…' : 'Create Schedule'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
