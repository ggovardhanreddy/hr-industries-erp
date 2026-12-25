'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { Plus, Filter, Thermometer, Stethoscope, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { RecordObservationModal } from './RecordObservationModal';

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

function formatDate(str: string) {
  if (!str) return '—';
  return new Date(str).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatTime(str: string) {
  if (!str) return '';
  return new Date(str).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

const severityConfig: Record<string, { label: string; className: string }> = {
  mild:     { label: 'Mild',     className: 'bg-green-100 text-green-700' },
  moderate: { label: 'Moderate', className: 'bg-yellow-100 text-yellow-700' },
  severe:   { label: 'Severe',   className: 'bg-orange-100 text-orange-700' },
  critical: { label: 'Critical', className: 'bg-red-100 text-red-700 animate-pulse' },
};

interface ObservationsListClientProps {
  initialObservations: any[];
}

export function ObservationsListClient({ initialObservations }: ObservationsListClientProps) {
  const qc = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [filterSeverity, setFilterSeverity] = useState('');
  const [filterRequiresVet, setFilterRequiresVet] = useState(false);
  const [filterSymptom, setFilterSymptom] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const { data: observations = [], isLoading, refetch } = useQuery<any[]>({
    queryKey: ['all-observations'],
    queryFn: () => apiCall<any>('/api/v1/health/observations?limit=200').then(d => Array.isArray(d) ? d : (d as any)?.data ?? []),
    initialData: initialObservations,
    refetchInterval: 60000,
  });

  // Client-side filtering
  const filtered = observations.filter(obs => {
    if (filterSeverity && obs.severity !== filterSeverity) return false;
    if (filterRequiresVet && !obs.requires_vet) return false;
    if (filterSymptom && !obs.symptom?.toLowerCase().includes(filterSymptom.toLowerCase())) return false;
    if (dateFrom && obs.observed_at && obs.observed_at < dateFrom) return false;
    if (dateTo && obs.observed_at && obs.observed_at > dateTo + 'T23:59:59') return false;
    return true;
  }).sort((a, b) => (b.observed_at ?? b.created_at ?? '').localeCompare(a.observed_at ?? a.created_at ?? ''));

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Stethoscope className="w-6 h-6 text-purple-500" />
            Health Observations
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            All symptom observations across the farm · {observations.length} total
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => refetch()}
            disabled={isLoading}
            className="flex items-center gap-1.5 px-3 py-2 text-sm text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg"
          >
            <RefreshCw className={cn('w-4 h-4', isLoading && 'animate-spin')} />
          </button>
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors"
          >
            <Plus className="w-4 h-4" />
            Record Observation
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-4">
        <div className="flex items-center gap-2 mb-3">
          <Filter className="w-4 h-4 text-gray-400" />
          <span className="text-sm font-medium text-gray-600 dark:text-gray-300">Filters</span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <select
            value={filterSeverity}
            onChange={e => setFilterSeverity(e.target.value)}
            className="px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
          >
            <option value="">All Severities</option>
            {['mild', 'moderate', 'severe', 'critical'].map(s => (
              <option key={s} value={s} className="capitalize">{s.charAt(0).toUpperCase() + s.slice(1)}</option>
            ))}
          </select>
          <input
            type="text"
            value={filterSymptom}
            onChange={e => setFilterSymptom(e.target.value)}
            placeholder="Symptom…"
            className="px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
          <input
            type="date"
            value={dateFrom}
            onChange={e => setDateFrom(e.target.value)}
            className="px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
          <input
            type="date"
            value={dateTo}
            onChange={e => setDateTo(e.target.value)}
            className="px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
          <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800">
            <input
              type="checkbox"
              checked={filterRequiresVet}
              onChange={e => setFilterRequiresVet(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300 text-red-600"
            />
            <span className="text-sm text-gray-700 dark:text-gray-300">Requires Vet</span>
          </label>
        </div>
        {(filterSeverity || filterSymptom || dateFrom || dateTo || filterRequiresVet) && (
          <button
            onClick={() => { setFilterSeverity(''); setFilterSymptom(''); setDateFrom(''); setDateTo(''); setFilterRequiresVet(false); }}
            className="mt-2 text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 underline"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
        <div className="p-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
          <span className="text-sm text-gray-500">
            Showing {filtered.length} of {observations.length} observations
          </span>
        </div>

        {isLoading ? (
          <div className="p-8 text-center">
            <div className="w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full animate-spin mx-auto" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <Stethoscope className="w-12 h-12 text-gray-200 mx-auto mb-3" />
            <p className="text-sm text-gray-400">No observations match your filters</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 dark:border-gray-800 text-xs text-gray-400">
                  <th className="text-left px-4 py-3">Date & Time</th>
                  <th className="text-left px-3 py-3">Animal</th>
                  <th className="text-left px-3 py-3">Symptom</th>
                  <th className="text-left px-3 py-3">Severity</th>
                  <th className="text-left px-3 py-3">Temp</th>
                  <th className="text-left px-3 py-3">Requires Vet</th>
                  <th className="text-left px-3 py-3">Status</th>
                  <th className="text-left px-4 py-3">Reported By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                {filtered.map((obs: any) => {
                  const sev = severityConfig[obs.severity] ?? severityConfig.mild;
                  return (
                    <tr key={obs.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-900 dark:text-white">{formatDate(obs.observed_at ?? obs.created_at)}</p>
                        <p className="text-xs text-gray-400">{formatTime(obs.observed_at ?? obs.created_at)}</p>
                      </td>
                      <td className="px-3 py-3">
                        <Link
                          href={`/dairy/${obs.entity_type === 'calf' ? 'calves' : 'cows'}/${obs.entity_id}`}
                          className="font-medium text-gray-900 dark:text-white hover:text-[#176B4A] hover:underline"
                        >
                          {obs.entity_name ?? obs.entity_id}
                        </Link>
                        <p className="text-xs text-gray-400">{obs.entity_type}</p>
                      </td>
                      <td className="px-3 py-3">
                        <span className="px-2 py-0.5 rounded-full text-xs bg-purple-100 text-purple-700">
                          {obs.symptom?.replace(/_/g, ' ') ?? '—'}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <span className={cn('px-2 py-0.5 rounded-full text-xs font-medium', sev.className)}>
                          {sev.label}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-gray-500">
                        {obs.temperature_c ? (
                          <span className="flex items-center gap-1">
                            <Thermometer className="w-3 h-3" />
                            {obs.temperature_c}°C
                          </span>
                        ) : '—'}
                      </td>
                      <td className="px-3 py-3">
                        {obs.requires_vet ? (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-medium">Yes</span>
                        ) : (
                          <span className="text-xs text-gray-400">No</span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <span className={cn(
                          'text-xs px-2 py-0.5 rounded-full font-medium',
                          obs.recovery_status === 'recovered'
                            ? 'bg-green-100 text-green-700'
                            : obs.recovery_status === 'worsened'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-gray-100 text-gray-500'
                        )}>
                          {obs.recovery_status ?? 'monitoring'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-500 text-xs">{obs.observed_by ?? '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <RecordObservationModal
          onClose={() => {
            setShowModal(false);
            qc.invalidateQueries({ queryKey: ['all-observations'] });
          }}
        />
      )}
    </div>
  );
}
