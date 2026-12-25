'use client';

import { useState } from 'react';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { X, AlertTriangle, Thermometer, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://hrgroups-api.govardhan-reddy-g-94.workers.dev';

function getToken() {
  if (typeof document === 'undefined') return null;
  return document.cookie.match(/hrg_session=([^;]+)/)?.[1] ?? null;
}

async function apiCall<T>(path: string, options?: RequestInit): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) throw new Error((data as any).error || 'API error');
  return data as T;
}

const SYMPTOMS = [
  { key: 'cough',               label: 'Cough',              emoji: '\ud83e\udd27' },
  { key: 'nasal_discharge',     label: 'Nasal Discharge',    emoji: '\ud83d\udca7' },
  { key: 'fever',               label: 'Fever',              emoji: '\ud83c\udf21\ufe0f' },
  { key: 'reduced_appetite',    label: 'Reduced Appetite',   emoji: '\ud83d\udc4e' },
  { key: 'reduced_milk',        label: 'Reduced Milk',       emoji: '\ud83e\udd5b' },
  { key: 'weakness',            label: 'Weakness',           emoji: '\ud83d\udca4' },
  { key: 'dullness',            label: 'Dullness',           emoji: '\ud83d\ude11' },
  { key: 'diarrhoea',           label: 'Diarrhoea',          emoji: '\ud83d\udca9' },
  { key: 'abnormal_behaviour',  label: 'Abnormal Behaviour', emoji: '\ud83d\ude35' },
  { key: 'breathing_difficulty',label: 'Breathing Difficulty',emoji: '\ud83d\udca8' },
  { key: 'wound',               label: 'Wound',              emoji: '\ud83e\ude78' },
  { key: 'swelling',            label: 'Swelling',           emoji: '\ud83d\udca6' },
  { key: 'limping',             label: 'Limping',            emoji: '\ud83e\uddb6' },
  { key: 'eye_discharge',       label: 'Eye Discharge',      emoji: '\ud83d\udc41\ufe0f' },
  { key: 'udder_issue',         label: 'Udder Issue',        emoji: '\ud83d\udc04' },
  { key: 'other',               label: 'Other',              emoji: '\ud83d\udccb' },
];

const SEVERITIES = [
  { key: 'mild',     label: 'Mild',     className: 'border-green-400 bg-green-50 text-green-700 hover:bg-green-100' },
  { key: 'moderate', label: 'Moderate', className: 'border-yellow-400 bg-yellow-50 text-yellow-700 hover:bg-yellow-100' },
  { key: 'severe',   label: 'Severe',   className: 'border-orange-400 bg-orange-50 text-orange-700 hover:bg-orange-100' },
  { key: 'critical', label: 'Critical', className: 'border-red-500 bg-red-50 text-red-700 hover:bg-red-100' },
];

interface RecordObservationModalProps {
  cowId?: string;
  cowName?: string;
  entityType?: 'cow' | 'calf';
  onClose: () => void;
}

export function RecordObservationModal({ cowId, cowName, entityType: defaultEntityType, onClose }: RecordObservationModalProps) {
  const qc = useQueryClient();
  const [entityType, setEntityType] = useState<'cow' | 'calf'>(defaultEntityType ?? 'cow');
  const [entityId, setEntityId] = useState(cowId ?? '');
  const [symptom, setSymptom] = useState('');
  const [severity, setSeverity] = useState('');
  const [temperatureC, setTemperatureC] = useState('');
  const [durationHours, setDurationHours] = useState('');
  const [observedAt, setObservedAt] = useState(() => new Date().toISOString().slice(0, 16));
  const [notes, setNotes] = useState('');
  const [requiresVet, setRequiresVet] = useState(false);
  const [saved, setSaved] = useState(false);
  const [criticalAlert, setCriticalAlert] = useState(false);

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

  const cows = cowsData ?? [];
  const calves = calvesData ?? [];

  const mutation = useMutation({
    mutationFn: (body: any) => apiCall('/api/v1/health/observations', { method: 'POST', body: JSON.stringify(body) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['health-dashboard'] });
      qc.invalidateQueries({ queryKey: ['observations', entityId] });
      if (severity === 'critical') { setCriticalAlert(true); }
      else { setSaved(true); setTimeout(onClose, 1500); }
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!entityId || !symptom || !severity) return;
    mutation.mutate({
      entity_type: entityType, entity_id: entityId, symptom, severity,
      temperature_c: temperatureC ? parseFloat(temperatureC) : undefined,
      duration_hours: durationHours ? parseInt(durationHours) : undefined,
      observed_at: new Date(observedAt).toISOString(),
      notes: notes || undefined,
      requires_vet: requiresVet || severity === 'critical',
    });
  };

  if (criticalAlert) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md p-6 text-center">
          <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-8 h-8 text-red-600" />
          </div>
          <h3 className="text-lg font-bold text-red-700 mb-2">\u26a0\ufe0f Critical Observation Recorded</h3>
          <p className="text-sm text-gray-600 mb-4">Contact veterinarian immediately. This is not a diagnosis \u2014 only a qualified veterinarian can assess the animal.</p>
          <p className="text-xs text-gray-400 italic mb-6">The observation has been recorded and the farm will be notified.</p>
          <button onClick={onClose} className="px-6 py-2.5 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-xl">Close</button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-gray-800">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Record Symptom Observation</h2>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"><X className="w-4 h-4 text-gray-500" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-6">
          {/* 1. Animal */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">1. Animal</h3>
            {!cowId && (
              <div className="flex gap-2 mb-3">
                {(['cow', 'calf'] as const).map(et => (
                  <button key={et} type="button" onClick={() => { setEntityType(et); setEntityId(''); }}
                    className={cn('flex-1 py-2 text-sm font-medium rounded-lg border-2', entityType === et ? 'border-[#176B4A] bg-green-50 text-[#176B4A]' : 'border-gray-200 text-gray-500')}>
                    {et === 'cow' ? '\ud83d\udc04 Cow' : '\ud83d\udc2e Calf'}
                  </button>
                ))}
              </div>
            )}
            {cowId ? (
              <div className="flex items-center gap-2 p-3 bg-amber-50 rounded-lg border border-amber-200">
                <span className="text-xl">\ud83d\udc04</span>
                <span className="text-sm font-medium text-gray-900">{cowName ?? cowId}</span>
              </div>
            ) : (
              <select value={entityId} onChange={e => setEntityId(e.target.value)} required
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#176B4A]">
                <option value="">Select {entityType}\u2026</option>
                {(entityType === 'cow' ? cows : calves).map((a: any) => (
                  <option key={a.id} value={a.id}>{a.name ?? a.cow_id ?? a.calf_id ?? a.id}</option>
                ))}
              </select>
            )}
          </div>
          {/* 2. Symptom */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">2. Symptom</h3>
            <div className="grid grid-cols-4 gap-2">
              {SYMPTOMS.map(s => (
                <button key={s.key} type="button" onClick={() => setSymptom(s.key)}
                  className={cn('flex flex-col items-center gap-1 p-2.5 rounded-xl border-2 text-center transition-all',
                    symptom === s.key ? 'border-[#176B4A] bg-green-50' : 'border-gray-100 hover:border-gray-300')}>
                  <span className="text-xl leading-none">{s.emoji}</span>
                  <span className="text-xs text-gray-700 leading-tight">{s.label}</span>
                </button>
              ))}
            </div>
          </div>
          {/* 3. Severity */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">3. Severity</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {SEVERITIES.map(sev => (
                <button key={sev.key} type="button" onClick={() => { setSeverity(sev.key); if (sev.key === 'critical') setRequiresVet(true); }}
                  className={cn('py-3 text-sm font-semibold rounded-xl border-2 transition-all', sev.className, severity === sev.key ? 'ring-2 ring-offset-1 ring-current' : '')}>
                  {sev.label}
                </button>
              ))}
            </div>
            {severity === 'critical' && (
              <div className="mt-3 flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
                <AlertTriangle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-red-700">\u26a0\ufe0f Contact veterinarian immediately. This is not a diagnosis.</p>
              </div>
            )}
          </div>
          {/* 4. Measurements */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">4. Measurements (optional)</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-gray-500 mb-1 flex items-center gap-1"><Thermometer className="w-3 h-3" /> Temperature (\u00b0C)</label>
                <input type="number" value={temperatureC} onChange={e => setTemperatureC(e.target.value)} placeholder="e.g. 39.5" step="0.1" min="35" max="45"
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#176B4A]" />
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1 flex items-center gap-1"><Clock className="w-3 h-3" /> Duration (hours)</label>
                <input type="number" value={durationHours} onChange={e => setDurationHours(e.target.value)} placeholder="e.g. 24" min="0"
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#176B4A]" />
              </div>
            </div>
          </div>
          {/* 5. Details */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">5. Details</h3>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-gray-500 mb-1 block">Observed Date &amp; Time</label>
                <input type="datetime-local" value={observedAt} onChange={e => setObservedAt(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#176B4A]" />
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1 block">Notes</label>
                <textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Describe what you observed\u2026" rows={3}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#176B4A] resize-none" />
              </div>
            </div>
          </div>
          {/* 6. Requires Vet */}
          <label className="flex items-center gap-3 p-3 rounded-lg border border-gray-200 cursor-pointer hover:bg-gray-50">
            <input type="checkbox" checked={requiresVet} onChange={e => setRequiresVet(e.target.checked)} className="w-4 h-4 rounded border-gray-300 text-red-600" />
            <div>
              <p className="text-sm font-medium text-gray-900 dark:text-white">Contact veterinarian urgently</p>
              <p className="text-xs text-gray-500">Flag this animal as needing vet attention</p>
            </div>
          </label>
          {saved && <div className="p-3 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700 text-center">\u2713 Observation recorded successfully</div>}
          {mutation.isError && <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{(mutation.error as Error)?.message ?? 'Failed to save'}</div>}
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 text-sm font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl">Cancel</button>
            <button type="submit" disabled={!entityId || !symptom || !severity || mutation.isPending}
              className={cn('flex-1 py-2.5 text-sm font-semibold text-white rounded-xl', severity === 'critical' ? 'bg-red-600 hover:bg-red-700 disabled:bg-red-300' : 'bg-[#176B4A] hover:bg-green-700 disabled:bg-green-300')}>
              {mutation.isPending ? 'Saving\u2026' : 'Save Observation'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
