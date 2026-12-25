'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import {
  ArrowLeft, Baby, Heart, Scale, Milk,
  Info, Tag, Layers, Pill, AlertTriangle, RefreshCw,
} from 'lucide-react';
import { cn, formatDate, formatNumber } from '@/lib/utils';

// ─── API helpers ─────────────────────────────────────────────────────────────

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://hrgroups-api.govardhan-reddy-g-94.workers.dev';

function getToken() {
  if (typeof document === 'undefined') return null;
  return document.cookie.match(/hrg_session=([^;]+)/)?.[1] ?? null;
}

async function apiCall<T>(path: string): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  const data = await res.json();
  if (!res.ok) throw new Error((data as any).error || 'API error');
  return data as T;
}

// ─── Types ───────────────────────────────────────────────────────────────────

interface Calf {
  id: string;
  calf_id: string;
  name?: string;
  sex?: string;
  birth_date?: string;
  breed?: string;
  birth_weight?: number;
  shed?: string;
  status?: string;
  mother_id?: string;
  photo_url?: string;
  notes?: string;
  mother?: { id?: string; name?: string; cow_id?: string };
}

interface WeightRecord {
  id: string;
  weigh_date: string;
  weight_kg: number;
  notes?: string;
}

interface FeedingRecord {
  id: string;
  feed_date: string;
  feed_type?: string;
  quantity_ml?: number;
  notes?: string;
}

interface HealthRecord {
  id: string;
  record_type: string;
  record_date: string;
  diagnosis?: string;
  symptoms?: string;
  vet_name?: string;
  cost?: number;
}

type Tab = 'overview' | 'growth' | 'feeding' | 'health' | 'medicines';

function calcAge(dateStr?: string): string {
  if (!dateStr) return '—';
  const birth = new Date(dateStr);
  const now = new Date();
  const months = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth());
  if (months < 1) return 'Newborn';
  if (months < 24) return `${months} months`;
  return `${Math.floor(months / 12)} yrs ${months % 12} mo`;
}

interface CalfDetailClientProps {
  calfId: string;
  initialCalf: Calf;
  initialWeights: WeightRecord[];
  initialFeeding: FeedingRecord[];
  initialHealth: HealthRecord[];
}

export function CalfDetailClient({
  calfId,
  initialCalf,
  initialWeights,
  initialFeeding,
  initialHealth,
}: CalfDetailClientProps) {
  const [activeTab, setActiveTab] = useState<Tab>('overview');

  const { data: calf } = useQuery({
    queryKey: ['calf', calfId],
    queryFn: () => apiCall<any>(`/api/v1/dairy/calves/${calfId}`).then(d => (d as any)?.data ?? d),
    initialData: initialCalf,
  });

  const { data: weights = [], isLoading: weightsLoading, error: weightsError, refetch: refetchWeights } = useQuery({
    queryKey: ['calf-weights', calfId],
    queryFn: () => apiCall<any>(`/api/v1/dairy/calves/${calfId}/weights`).then(d => Array.isArray(d) ? d : (d as any)?.data ?? []),
    initialData: initialWeights.length > 0 ? initialWeights : undefined,
    enabled: activeTab === 'growth',
  });

  const { data: feeding = [], isLoading: feedingLoading, error: feedingError, refetch: refetchFeeding } = useQuery({
    queryKey: ['calf-feeding', calfId],
    queryFn: () => apiCall<any>(`/api/v1/dairy/calves/${calfId}/feeding`).then(d => Array.isArray(d) ? d : (d as any)?.data ?? []),
    initialData: initialFeeding.length > 0 ? initialFeeding : undefined,
    enabled: activeTab === 'feeding',
  });

  const { data: healthRecords = [], isLoading: healthLoading, error: healthError, refetch: refetchHealth } = useQuery({
    queryKey: ['calf-health', calfId],
    queryFn: () => apiCall<any>(`/api/v1/dairy/calves/${calfId}/health`).then(d => Array.isArray(d) ? d : (d as any)?.data ?? []),
    initialData: initialHealth.length > 0 ? initialHealth : undefined,
    enabled: activeTab === 'health',
  });

  const { data: prescriptions = [], isLoading: rxLoading } = useQuery({
    queryKey: ['calf-prescriptions', calfId],
    queryFn: () => apiCall<any>(`/api/v1/medicines/prescriptions?entity_type=calf&entity_id=${calfId}`).then(d => Array.isArray(d) ? d : (d as any)?.data ?? []),
    enabled: activeTab === 'medicines',
  });

  const calfData: Calf = calf ?? initialCalf;
  const displayName = calfData.name || calfData.calf_id;

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Overview',  icon: <Info className="w-4 h-4" /> },
    { id: 'growth',   label: 'Growth',    icon: <Scale className="w-4 h-4" /> },
    { id: 'feeding',  label: 'Feeding',   icon: <Milk className="w-4 h-4" /> },
    { id: 'health',   label: 'Health',    icon: <Heart className="w-4 h-4" /> },
    { id: 'medicines',label: 'Medicines', icon: <Pill className="w-4 h-4" /> },
  ];

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-5xl mx-auto">
      {/* Back */}
      <div>
        <Link href="/dairy/calves" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 mb-4">
          <ArrowLeft className="w-4 h-4" />
          Back to Calves
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center text-2xl">
              🐄
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{displayName}</h1>
                <span className={cn(
                  'text-xs px-2 py-0.5 rounded-full font-medium',
                  calfData.sex === 'female' ? 'bg-pink-100 text-pink-700' : 'bg-blue-100 text-blue-700'
                )}>
                  {calfData.sex ?? 'unknown sex'}
                </span>
                <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-green-100 text-green-700">
                  {calfData.status ?? 'active'}
                </span>
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                {calfData.calf_id}
                {calfData.breed && ` · ${calfData.breed}`}
                {calfData.shed && ` · Shed ${calfData.shed}`}
              </p>
              {calfData.mother && (
                <p className="text-xs text-gray-400 mt-0.5">
                  Mother:{' '}
                  <Link href={`/dairy/cows/${calfData.mother.id ?? calfData.mother_id}`} className="text-amber-600 hover:underline">
                    {calfData.mother.name || calfData.mother.cow_id || calfData.mother_id}
                  </Link>
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Tab bar */}
      <div className="border-b border-gray-200 dark:border-gray-800 overflow-x-auto">
        <nav className="flex gap-0.5 -mb-px min-w-max">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'flex items-center gap-1.5 px-4 py-3 text-sm font-medium border-b-2 transition-colors',
                activeTab === tab.id
                  ? 'border-[#176B4A] text-[#176B4A] dark:text-green-400'
                  : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
              )}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab content */}
      <div>

        {/* OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Stats */}
            <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                <Tag className="w-4 h-4 text-amber-500" />
                Identity
              </h3>
              <dl className="space-y-3">
                <DetailRow label="Calf ID"       value={calfData.calf_id} />
                <DetailRow label="Name"          value={calfData.name} />
                <DetailRow label="Sex"           value={calfData.sex} />
                <DetailRow label="Breed"         value={calfData.breed} />
                <DetailRow label="Birth Date"    value={calfData.birth_date ? formatDate(calfData.birth_date) : undefined} />
                <DetailRow label="Age"           value={calcAge(calfData.birth_date)} />
                <DetailRow label="Birth Weight"  value={calfData.birth_weight ? `${calfData.birth_weight} kg` : undefined} />
                <DetailRow label="Status"        value={calfData.status} />
              </dl>
            </div>

            <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                <Layers className="w-4 h-4 text-amber-500" />
                Location & Mother
              </h3>
              <dl className="space-y-3">
                <DetailRow label="Shed" value={calfData.shed} />
                <DetailRow label="Mother" value={
                  calfData.mother ? (
                    <Link href={`/dairy/cows/${calfData.mother.id ?? calfData.mother_id}`} className="text-amber-600 hover:underline">
                      {calfData.mother.name || calfData.mother.cow_id || calfData.mother_id}
                    </Link>
                  ) : calfData.mother_id ? (
                    <Link href={`/dairy/cows/${calfData.mother_id}`} className="text-amber-600 hover:underline">
                      {calfData.mother_id}
                    </Link>
                  ) : undefined
                } />
              </dl>
            </div>

            {calfData.notes && (
              <div className="md:col-span-2 bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-2 flex items-center gap-2">
                  <Info className="w-4 h-4 text-amber-500" />
                  Notes
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400 whitespace-pre-wrap">{calfData.notes}</p>
              </div>
            )}
          </div>
        )}

        {/* GROWTH */}
        {activeTab === 'growth' && (
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
            <div className="p-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <h3 className="font-semibold text-gray-900 dark:text-white text-sm flex items-center gap-2">
                <Scale className="w-4 h-4 text-green-500" />
                Weight Records
              </h3>
              {weightsError && (
                <button onClick={() => refetchWeights()} className="text-xs text-gray-400 flex items-center gap-1">
                  <RefreshCw className="w-3 h-3" /> Retry
                </button>
              )}
            </div>
            {weightsLoading && <Skeleton />}
            {!weightsLoading && (weights as WeightRecord[]).length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 dark:border-gray-800 text-xs text-gray-400">
                      <th className="text-left px-4 py-3">Date</th>
                      <th className="text-right px-3 py-3">Weight (kg)</th>
                      <th className="text-right px-4 py-3">Gain from birth</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                    {(weights as WeightRecord[]).map((w) => (
                      <tr key={w.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                        <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{formatDate(w.weigh_date)}</td>
                        <td className="px-3 py-3 text-right font-mono font-semibold text-green-700">{formatNumber(w.weight_kg, 1)}</td>
                        <td className="px-4 py-3 text-right text-gray-500 font-mono">
                          {calfData.birth_weight
                            ? `+${formatNumber(w.weight_kg - calfData.birth_weight, 1)} kg`
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : !weightsLoading ? (
              <Empty icon={<Scale className="w-10 h-10" />} message="No weight records yet" />
            ) : null}
          </div>
        )}

        {/* FEEDING */}
        {activeTab === 'feeding' && (
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
            <div className="p-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <h3 className="font-semibold text-gray-900 dark:text-white text-sm flex items-center gap-2">
                <Milk className="w-4 h-4 text-blue-500" />
                Milk Feeding Records
              </h3>
              {feedingError && (
                <button onClick={() => refetchFeeding()} className="text-xs text-gray-400 flex items-center gap-1">
                  <RefreshCw className="w-3 h-3" /> Retry
                </button>
              )}
            </div>
            {feedingLoading && <Skeleton />}
            {!feedingLoading && (feeding as FeedingRecord[]).length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 dark:border-gray-800 text-xs text-gray-400">
                      <th className="text-left px-4 py-3">Date</th>
                      <th className="text-left px-3 py-3">Feed Type</th>
                      <th className="text-right px-4 py-3">Qty (ml)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                    {(feeding as FeedingRecord[]).map((f) => (
                      <tr key={f.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                        <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{formatDate(f.feed_date)}</td>
                        <td className="px-3 py-3 text-gray-700 dark:text-gray-300">{f.feed_type || 'Milk'}</td>
                        <td className="px-4 py-3 text-right font-mono text-blue-600">{f.quantity_ml ? formatNumber(f.quantity_ml, 0) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : !feedingLoading ? (
              <Empty icon={<Milk className="w-10 h-10" />} message="No feeding records yet" />
            ) : null}
          </div>
        )}

        {/* HEALTH */}
        {activeTab === 'health' && (
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
            <div className="p-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <h3 className="font-semibold text-gray-900 dark:text-white text-sm flex items-center gap-2">
                <Heart className="w-4 h-4 text-red-500" />
                Health Records
              </h3>
              {healthError && (
                <button onClick={() => refetchHealth()} className="text-xs text-gray-400 flex items-center gap-1">
                  <RefreshCw className="w-3 h-3" /> Retry
                </button>
              )}
            </div>
            {healthLoading && <Skeleton />}
            {!healthLoading && (healthRecords as HealthRecord[]).length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 dark:border-gray-800 text-xs text-gray-400">
                      <th className="text-left px-4 py-3">Date</th>
                      <th className="text-left px-3 py-3">Type</th>
                      <th className="text-left px-3 py-3">Diagnosis</th>
                      <th className="text-left px-4 py-3">Vet</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                    {(healthRecords as HealthRecord[]).map((r) => (
                      <tr key={r.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                        <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{formatDate(r.record_date)}</td>
                        <td className="px-3 py-3">
                          <span className="text-xs px-2 py-0.5 rounded-full bg-orange-100 text-orange-700">{r.record_type}</span>
                        </td>
                        <td className="px-3 py-3 text-gray-700 dark:text-gray-300">{r.diagnosis || r.symptoms || '—'}</td>
                        <td className="px-4 py-3 text-gray-500">{r.vet_name || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : !healthLoading ? (
              <Empty icon={<Heart className="w-10 h-10" />} message="No health records yet" />
            ) : null}
          </div>
        )}

        {/* MEDICINES */}
        {activeTab === 'medicines' && (
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
            <div className="p-4 border-b border-gray-100 dark:border-gray-800">
              <h3 className="font-semibold text-gray-900 dark:text-white text-sm flex items-center gap-2">
                <Pill className="w-4 h-4 text-amber-500" />
                Prescriptions & Medicines
              </h3>
            </div>
            {rxLoading && <Skeleton />}
            {!rxLoading && (prescriptions as any[]).length > 0 ? (
              <div className="divide-y divide-gray-50 dark:divide-gray-800">
                {(prescriptions as any[]).map((rx: any) => (
                  <div key={rx.id} className="px-4 py-3 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-900 dark:text-white">{rx.medicine_name || 'Unknown medicine'}</p>
                      <p className="text-xs text-gray-500">{rx.dosage} · {rx.frequency}</p>
                      <p className="text-xs text-gray-400">{formatDate(rx.prescribed_date)}</p>
                    </div>
                    <span className={cn(
                      'text-xs px-2 py-0.5 rounded-full font-medium',
                      rx.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                    )}>
                      {rx.status ?? 'active'}
                    </span>
                  </div>
                ))}
              </div>
            ) : !rxLoading ? (
              <Empty icon={<Pill className="w-10 h-10" />} message="No prescriptions found" />
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function DetailRow({ label, value }: { label: string; value?: string | React.ReactNode }) {
  if (value === undefined || value === null || value === '') return null;
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="text-xs text-gray-500 dark:text-gray-400 flex-shrink-0 w-32">{label}</dt>
      <dd className="text-xs font-medium text-gray-900 dark:text-white text-right">{value}</dd>
    </div>
  );
}

function Skeleton() {
  return (
    <div className="p-4 space-y-3">
      {[...Array(4)].map((_, i) => (
        <div key={i} className="animate-pulse h-10 bg-gray-100 dark:bg-gray-800 rounded" />
      ))}
    </div>
  );
}

function Empty({ icon, message }: { icon: React.ReactNode; message: string }) {
  return (
    <div className="p-10 text-center">
      <div className="text-gray-200 dark:text-gray-700 mx-auto mb-3 w-10 h-10 flex items-center justify-center">{icon}</div>
      <p className="text-sm text-gray-400">{message}</p>
    </div>
  );
}
