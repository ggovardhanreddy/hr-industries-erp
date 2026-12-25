'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import {
  ArrowLeft, Milk, Heart, Dna, BarChart2,
  Calendar, Tag, Layers, Hash, Info,
} from 'lucide-react';
import { api } from '@/lib/api/client';
import { cn, formatDate, formatCurrency, formatNumber } from '@/lib/utils';
import { RecordMilkModal } from './RecordMilkModal';
import { AddHealthRecordModal } from './AddHealthRecordModal';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Cow {
  id: string;
  cow_id: string;
  ear_tag?: string;
  name?: string;
  breed?: string;
  birth_date?: string;
  purchase_date?: string;
  purchase_price?: number;
  shed?: string;
  section?: string;
  lactation_no?: number;
  status: string;
  notes?: string;
  created_at?: string;
}

interface MilkRecord {
  id: string;
  collection_date: string;
  morning_qty: number;
  evening_qty: number;
  rejected_qty?: number;
  fat_percent?: number;
  snf_percent?: number;
  notes?: string;
}

interface HealthRecord {
  id: string;
  record_type: string;
  record_date: string;
  symptoms?: string;
  diagnosis?: string;
  treatment?: string;
  vet_name?: string;
  cost?: number;
  notes?: string;
}

interface BreedingRecord {
  id: string;
  event_type: string;
  event_date: string;
  bull_name?: string;
  expected_calving?: string;
  outcome?: string;
  notes?: string;
}

interface CowDetailClientProps {
  cowId: string;
  initialCow: Cow;
  initialMilk: MilkRecord[];
  initialHealth: HealthRecord[];
  initialBreeding: BreedingRecord[];
}

// ─── Status config ────────────────────────────────────────────────────────────

const cowStatusConfig: Record<string, { label: string; className: string }> = {
  active:    { label: 'Active',    className: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300' },
  dry:       { label: 'Dry',       className: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300' },
  pregnant:  { label: 'Pregnant',  className: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300' },
  sold:      { label: 'Sold',      className: 'bg-gray-100 text-gray-500' },
  dead:      { label: 'Dead',      className: 'bg-red-100 text-red-700' },
};

const recordTypeConfig: Record<string, { label: string; className: string }> = {
  examination: { label: 'Exam',       className: 'bg-blue-100 text-blue-700' },
  vaccination:  { label: 'Vaccine',   className: 'bg-green-100 text-green-700' },
  treatment:    { label: 'Treatment', className: 'bg-orange-100 text-orange-700' },
  surgery:      { label: 'Surgery',   className: 'bg-red-100 text-red-700' },
  deworming:    { label: 'Deworming', className: 'bg-purple-100 text-purple-700' },
};

const breedingEventConfig: Record<string, { label: string; className: string }> = {
  heat:            { label: 'Heat',         className: 'bg-pink-100 text-pink-700' },
  insemination:    { label: 'AI',           className: 'bg-purple-100 text-purple-700' },
  pregnancy_check: { label: 'Preg. Check', className: 'bg-blue-100 text-blue-700' },
  calving:         { label: 'Calving',      className: 'bg-green-100 text-green-700' },
  abortion:        { label: 'Abortion',     className: 'bg-red-100 text-red-700' },
};

type Tab = 'overview' | 'milk' | 'health' | 'breeding';

// ─── Component ────────────────────────────────────────────────────────────────

export function CowDetailClient({
  cowId,
  initialCow,
  initialMilk,
  initialHealth,
  initialBreeding,
}: CowDetailClientProps) {
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [showMilkModal, setShowMilkModal] = useState(false);
  const [showHealthModal, setShowHealthModal] = useState(false);

  // Client-side refetch for live data (after modal submissions)
  const { data: milkRecords } = useQuery({
    queryKey: ['cow-milk', cowId],
    queryFn: () =>
      api.get<any>(`/api/v1/dairy/cows/${cowId}/milk`).then((d) =>
        Array.isArray(d) ? d : (d as any)?.data || []
      ),
    initialData: initialMilk,
  });

  const { data: healthRecords } = useQuery({
    queryKey: ['cow-health', cowId],
    queryFn: () =>
      api.get<any>(`/api/v1/dairy/cows/${cowId}/health`).then((d) =>
        Array.isArray(d) ? d : (d as any)?.data || []
      ),
    initialData: initialHealth,
  });

  const { data: breedingRecords } = useQuery({
    queryKey: ['cow-breeding', cowId],
    queryFn: () =>
      api.get<any>(`/api/v1/dairy/cows/${cowId}/breeding`).then((d) =>
        Array.isArray(d) ? d : (d as any)?.data || []
      ),
    initialData: initialBreeding,
  });

  const cow = initialCow;
  const statusCfg = cowStatusConfig[cow.status] || cowStatusConfig.active;
  const cowDisplayName = cow.name || cow.cow_id || cow.id;

  const tabs: { id: Tab; label: string; icon: React.ReactNode; count?: number }[] = [
    { id: 'overview',  label: 'Overview',     icon: <Info className="w-4 h-4" /> },
    { id: 'milk',      label: 'Milk Records', icon: <Milk className="w-4 h-4" />, count: milkRecords?.length },
    { id: 'health',    label: 'Health',       icon: <Heart className="w-4 h-4" />, count: healthRecords?.length },
    { id: 'breeding',  label: 'Breeding',     icon: <Dna className="w-4 h-4" />, count: breedingRecords?.length },
  ];

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      {/* Back + Header */}
      <div>
        <Link
          href="/dairy"
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Dairy
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center text-2xl font-bold text-amber-700 dark:text-amber-400">
              🐄
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{cowDisplayName}</h1>
                <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', statusCfg.className)}>
                  {statusCfg.label}
                </span>
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                {cow.cow_id}
                {cow.ear_tag && ` · Tag: ${cow.ear_tag}`}
                {cow.breed && ` · ${cow.breed}`}
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => setShowHealthModal(true)}
              className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/40 rounded-lg transition-colors"
            >
              <Heart className="w-4 h-4" />
              Add Health Record
            </button>
            <button
              onClick={() => setShowMilkModal(true)}
              className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
            >
              <Milk className="w-4 h-4" />
              Record Milk
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 dark:border-gray-800">
        <nav className="flex gap-1 -mb-px">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'flex items-center gap-1.5 px-4 py-3 text-sm font-medium border-b-2 transition-colors',
                activeTab === tab.id
                  ? 'border-amber-500 text-amber-700 dark:text-amber-400'
                  : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
              )}
            >
              {tab.icon}
              {tab.label}
              {tab.count !== undefined && (
                <span className={cn(
                  'ml-1 text-xs px-1.5 py-0.5 rounded-full',
                  activeTab === tab.id
                    ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400'
                    : 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400'
                )}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content */}
      <div>
        {/* ── Overview ── */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Identity */}
            <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                <Tag className="w-4 h-4 text-amber-500" />
                Identity
              </h3>
              <dl className="space-y-3">
                <DetailRow label="Cow ID"       value={cow.cow_id} />
                <DetailRow label="Ear Tag"      value={cow.ear_tag} />
                <DetailRow label="Name"         value={cow.name} />
                <DetailRow label="Breed"        value={cow.breed} />
                <DetailRow label="Status"       value={
                  <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', statusCfg.className)}>
                    {statusCfg.label}
                  </span>
                } />
                <DetailRow label="Lactation No" value={cow.lactation_no?.toString()} />
              </dl>
            </div>

            {/* Location */}
            <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                <Layers className="w-4 h-4 text-amber-500" />
                Location & Purchase
              </h3>
              <dl className="space-y-3">
                <DetailRow label="Shed"           value={cow.shed} />
                <DetailRow label="Section"        value={cow.section} />
                <DetailRow label="Birth Date"     value={cow.birth_date ? formatDate(cow.birth_date) : undefined} />
                <DetailRow label="Purchase Date"  value={cow.purchase_date ? formatDate(cow.purchase_date) : undefined} />
                <DetailRow label="Purchase Price" value={cow.purchase_price ? formatCurrency(cow.purchase_price) : undefined} />
                <DetailRow label="Registered"     value={cow.created_at ? formatDate(cow.created_at) : undefined} />
              </dl>
            </div>

            {/* Notes */}
            {cow.notes && (
              <div className="md:col-span-2 bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-2 flex items-center gap-2">
                  <Info className="w-4 h-4 text-amber-500" />
                  Notes
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400 whitespace-pre-wrap">{cow.notes}</p>
              </div>
            )}

            {/* Quick milk stats */}
            {milkRecords && milkRecords.length > 0 && (
              <div className="md:col-span-2 bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                  <BarChart2 className="w-4 h-4 text-blue-500" />
                  Milk Summary (Last 30 days)
                </h3>
                <div className="grid grid-cols-3 gap-4">
                  <div className="text-center p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                    <p className="text-xs text-gray-500 dark:text-gray-400">Records</p>
                    <p className="text-xl font-bold text-blue-700 dark:text-blue-400 mt-1">{milkRecords.length}</p>
                  </div>
                  <div className="text-center p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                    <p className="text-xs text-gray-500 dark:text-gray-400">Total Yield</p>
                    <p className="text-xl font-bold text-blue-700 dark:text-blue-400 mt-1">
                      {formatNumber(
                        milkRecords.reduce((s: number, r: MilkRecord) => s + (r.morning_qty || 0) + (r.evening_qty || 0), 0),
                        1
                      )} L
                    </p>
                  </div>
                  <div className="text-center p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                    <p className="text-xs text-gray-500 dark:text-gray-400">Avg / Day</p>
                    <p className="text-xl font-bold text-blue-700 dark:text-blue-400 mt-1">
                      {formatNumber(
                        milkRecords.reduce((s: number, r: MilkRecord) => s + (r.morning_qty || 0) + (r.evening_qty || 0), 0) / milkRecords.length,
                        1
                      )} L
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── Milk Records ── */}
        {activeTab === 'milk' && (
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
            <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
              <h3 className="font-semibold text-gray-900 dark:text-white text-sm flex items-center gap-2">
                <Milk className="w-4 h-4 text-blue-500" />
                Milk Records
              </h3>
              <button
                onClick={() => setShowMilkModal(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
              >
                <Milk className="w-3.5 h-3.5" />
                Record Milk
              </button>
            </div>
            {milkRecords && milkRecords.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 dark:border-gray-800 text-xs text-gray-400">
                      <th className="text-left px-4 py-3">Date</th>
                      <th className="text-right px-3 py-3">Morning (L)</th>
                      <th className="text-right px-3 py-3">Evening (L)</th>
                      <th className="text-right px-3 py-3">Total (L)</th>
                      <th className="text-right px-3 py-3">Rejected (L)</th>
                      <th className="text-right px-3 py-3">Fat %</th>
                      <th className="text-right px-4 py-3">SNF %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                    {(milkRecords as MilkRecord[]).map((record) => (
                      <tr key={record.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                        <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">
                          {formatDate(record.collection_date)}
                        </td>
                        <td className="px-3 py-3 text-right text-blue-600 font-mono">
                          {formatNumber(record.morning_qty, 1)}
                        </td>
                        <td className="px-3 py-3 text-right text-purple-600 font-mono">
                          {formatNumber(record.evening_qty, 1)}
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-semibold text-gray-900 dark:text-white">
                          {formatNumber((record.morning_qty || 0) + (record.evening_qty || 0), 1)}
                        </td>
                        <td className="px-3 py-3 text-right text-red-500 font-mono">
                          {record.rejected_qty ? formatNumber(record.rejected_qty, 1) : '—'}
                        </td>
                        <td className="px-3 py-3 text-right text-gray-600 dark:text-gray-400 font-mono">
                          {record.fat_percent ? `${record.fat_percent}%` : '—'}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-600 dark:text-gray-400 font-mono">
                          {record.snf_percent ? `${record.snf_percent}%` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-10 text-center">
                <Milk className="w-10 h-10 text-gray-200 dark:text-gray-700 mx-auto mb-3" />
                <p className="text-sm text-gray-400 mb-3">No milk records yet</p>
                <button
                  onClick={() => setShowMilkModal(true)}
                  className="text-sm text-blue-600 hover:underline"
                >
                  Record first milk collection
                </button>
              </div>
            )}
          </div>
        )}

        {/* ── Health ── */}
        {activeTab === 'health' && (
          <div className="space-y-6">
            {/* Symptom Observations */}
            <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
              <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
                <h3 className="font-semibold text-gray-900 dark:text-white text-sm flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-orange-500" />
                  Symptom Observations
                </h3>
                <button
                  onClick={() => setShowObsModal(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-orange-600 hover:bg-orange-700 rounded-lg transition-colors"
                >
                  <Heart className="w-3.5 h-3.5" />
                  Record Symptom
                </button>
              </div>
              {observations.length > 0 ? (
                <div className="divide-y divide-gray-50 dark:divide-gray-800">
                  {(observations as any[]).map((obs: any) => {
                    const severityClasses: Record<string, string> = {
                      mild:     'bg-green-100 text-green-700',
                      moderate: 'bg-yellow-100 text-yellow-700',
                      severe:   'bg-orange-100 text-orange-700',
                      critical: 'bg-red-100 text-red-700 animate-pulse',
                    };
                    const sevCls = severityClasses[obs.severity] ?? 'bg-gray-100 text-gray-600';
                    return (
                      <div key={obs.id} className={cn(
                        'p-4 border-l-4',
                        obs.severity === 'critical' ? 'border-red-500 bg-red-50/40 dark:bg-red-900/10' :
                        obs.severity === 'severe'   ? 'border-orange-400 bg-orange-50/40 dark:bg-orange-900/10' :
                        'border-gray-200'
                      )}>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', sevCls)}>
                                {obs.severity === 'critical' && <span className="inline-block w-1.5 h-1.5 rounded-full bg-red-600 mr-1 animate-pulse align-middle" />}
                                {obs.severity?.charAt(0).toUpperCase() + obs.severity?.slice(1)}
                              </span>
                              {obs.symptom && (
                                <span className="text-xs px-2 py-0.5 rounded-full bg-purple-100 text-purple-700">
                                  {obs.symptom.replace(/_/g, ' ')}
                                </span>
                              )}
                            </div>
                            <p className="text-sm text-gray-700 dark:text-gray-300 mt-1">{obs.notes || '—'}</p>
                            <div className="flex items-center gap-3 mt-1 text-xs text-gray-400">
                              <span>{formatDate(obs.observed_at ?? obs.created_at)}</span>
                              {obs.temperature_c && <span>🌡️ {obs.temperature_c}°C</span>}
                              {obs.observed_by && <span>By {obs.observed_by}</span>}
                            </div>
                          </div>
                          {obs.requires_vet && (
                            <span className="text-xs px-2 py-1 rounded-lg bg-red-100 text-red-700 font-medium flex-shrink-0">Vet Required</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-8 text-center">
                  <AlertTriangle className="w-10 h-10 text-gray-200 dark:text-gray-700 mx-auto mb-3" />
                  <p className="text-sm text-gray-400 mb-2">No symptom observations yet</p>
                  <button onClick={() => setShowObsModal(true)} className="text-sm text-orange-600 hover:underline">Record first observation</button>
                </div>
              )}
            </div>

            {/* Vet Health Records */}
            <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
              <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
                <h3 className="font-semibold text-gray-900 dark:text-white text-sm flex items-center gap-2">
                  <Heart className="w-4 h-4 text-red-500" />
                  Vet Health Records
                </h3>
                <button
                  onClick={() => setShowHealthModal(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors"
                >
                  <Heart className="w-3.5 h-3.5" />
                  Add Record
                </button>
              </div>
              {healthRecords && healthRecords.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-100 dark:border-gray-800 text-xs text-gray-400">
                        <th className="text-left px-4 py-3">Date</th>
                        <th className="text-left px-3 py-3">Type</th>
                        <th className="text-left px-3 py-3">Diagnosis</th>
                        <th className="text-left px-3 py-3">Vet</th>
                        <th className="text-right px-4 py-3">Cost</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                      {(healthRecords as HealthRecord[]).map((record) => {
                        const typeCfg = recordTypeConfig[record.record_type] || { label: record.record_type, className: 'bg-gray-100 text-gray-600' };
                        return (
                          <tr key={record.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                            <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">
                              {formatDate(record.record_date)}
                            </td>
                            <td className="px-3 py-3">
                              <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', typeCfg.className)}>
                                {typeCfg.label}
                              </span>
                            </td>
                            <td className="px-3 py-3 text-gray-700 dark:text-gray-300">
                              {record.diagnosis || record.symptoms || '—'}
                            </td>
                            <td className="px-3 py-3 text-gray-500 dark:text-gray-400">
                              {record.vet_name || '—'}
                            </td>
                            <td className="px-4 py-3 text-right text-gray-900 dark:text-white font-mono">
                              {record.cost ? formatCurrency(record.cost) : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-10 text-center">
                  <Heart className="w-10 h-10 text-gray-200 dark:text-gray-700 mx-auto mb-3" />
                  <p className="text-sm text-gray-400 mb-3">No health records yet</p>
                  <button
                    onClick={() => setShowHealthModal(true)}
                    className="text-sm text-red-600 hover:underline"
                  >
                    Add first health record
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── Breeding ── */}
        {activeTab === 'breeding' && (
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
            <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
              <h3 className="font-semibold text-gray-900 dark:text-white text-sm flex items-center gap-2">
                <Dna className="w-4 h-4 text-purple-500" />
                Breeding Events
              </h3>
            </div>
            {breedingRecords && breedingRecords.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 dark:border-gray-800 text-xs text-gray-400">
                      <th className="text-left px-4 py-3">Date</th>
                      <th className="text-left px-3 py-3">Event</th>
                      <th className="text-left px-3 py-3">Bull / Sire</th>
                      <th className="text-left px-3 py-3">Expected Calving</th>
                      <th className="text-left px-4 py-3">Outcome</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                    {(breedingRecords as BreedingRecord[]).map((record) => {
                      const eventCfg = breedingEventConfig[record.event_type] || { label: record.event_type, className: 'bg-gray-100 text-gray-600' };
                      return (
                        <tr key={record.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                          <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">
                            {formatDate(record.event_date)}
                          </td>
                          <td className="px-3 py-3">
                            <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', eventCfg.className)}>
                              {eventCfg.label}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-gray-700 dark:text-gray-300">
                            {record.bull_name || '—'}
                          </td>
                          <td className="px-3 py-3 text-gray-500 dark:text-gray-400">
                            {record.expected_calving ? formatDate(record.expected_calving) : '—'}
                          </td>
                          <td className="px-4 py-3 text-gray-500 dark:text-gray-400">
                            {record.outcome || '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-10 text-center">
                <Dna className="w-10 h-10 text-gray-200 dark:text-gray-700 mx-auto mb-3" />
                <p className="text-sm text-gray-400">No breeding events recorded</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modals */}
      {showMilkModal && (
        <RecordMilkModal
          cowId={cowId}
          cowName={cowDisplayName}
          onClose={() => setShowMilkModal(false)}
        />
      )}
      {showHealthModal && (
        <AddHealthRecordModal
          cowId={cowId}
          cowName={cowDisplayName}
          onClose={() => setShowHealthModal(false)}
        />
      )}
    </div>
  );
}

// ─── Helper ───────────────────────────────────────────────────────────────────

function DetailRow({
  label,
  value,
}: {
  label: string;
  value?: string | React.ReactNode;
}) {
  if (value === undefined || value === null || value === '') return null;
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="text-xs text-gray-500 dark:text-gray-400 flex-shrink-0 w-32">{label}</dt>
      <dd className="text-xs font-medium text-gray-900 dark:text-white text-right">
        {value}
      </dd>
    </div>
  );
}
