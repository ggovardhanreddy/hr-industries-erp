'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
<<<<<<< HEAD
import Link from 'next/link';
import {
  HeartPulse, Syringe, AlertTriangle, CheckCircle2,
  Clock, Stethoscope, Activity, Calendar, ChevronRight,
  RefreshCw, Thermometer, FlaskConical,
  Plus, Eye, SkipForward,
} from 'lucide-react';
=======
import {
  HeartPulse, AlertTriangle, Clock, Calendar, Activity,
  TrendingUp, ChevronRight, RefreshCw, Plus, Pill,
  CheckCircle, XCircle, Bell, Syringe, Thermometer,
} from 'lucide-react';
import Link from 'next/link';
>>>>>>> feature/journal-photos-eartag
import { cn } from '@/lib/utils';
import { RecordObservationModal } from './RecordObservationModal';
import { ConfirmDoseModal } from './ConfirmDoseModal';
import { CreateScheduleModal } from './CreateScheduleModal';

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

<<<<<<< HEAD
function formatDate(str: string) {
  if (!str) return '\u2014';
  return new Date(str).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatTime(str: string) {
  if (!str) return '\u2014';
  return new Date(str).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

function daysUntil(dateStr: string): number {
  const target = new Date(dateStr);
  const now = new Date();
  return Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

const severityConfig: Record<string, { label: string; className: string }> = {
  mild:     { label: 'Mild',     className: 'bg-green-100 text-green-700' },
  moderate: { label: 'Moderate', className: 'bg-yellow-100 text-yellow-700' },
  severe:   { label: 'Severe',   className: 'bg-orange-100 text-orange-700' },
  critical: { label: 'Critical', className: 'bg-red-100 text-red-700 animate-pulse' },
};

interface HealthCommandCentreProps {
  initialData: any | null;
}

export function HealthCommandCentre({ initialData }: HealthCommandCentreProps) {
  const qc = useQueryClient();
  const [showObsModal, setShowObsModal] = useState(false);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [confirmDose, setConfirmDose] = useState<any | null>(null);

  const { data: dashboard, isLoading, refetch } = useQuery({
    queryKey: ['health-dashboard'],
    queryFn: () => apiCall<any>('/api/v1/health/dashboard').then(d => d?.data ?? d),
    initialData: initialData ?? undefined,
    refetchInterval: 60000,
  });

  const skipDoseMutation = useMutation({
    mutationFn: (doseId: string) =>
      apiCall(`/api/v1/schedules/doses/${doseId}/skip`, { method: 'PATCH', body: JSON.stringify({ skip_reason: 'Skipped from dashboard' }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['health-dashboard'] }),
  });

  const stats = dashboard?.stats ?? {};
  const urgentAlerts = dashboard?.urgent_alerts ?? [];
  const dueToday = dashboard?.medicines_due_today ?? [];
  const missed = dashboard?.missed_doses ?? [];
  const activeTreatments = dashboard?.active_treatments ?? [];
  const upcoming = dashboard?.upcoming_vaccinations ?? [];
  const todayObs = dashboard?.today_observations ?? [];
  const trend = dashboard?.health_trend ?? [];

  function HealthTrendChart() {
    if (trend.length === 0) return <div className="flex items-center justify-center h-24 text-sm text-gray-400">No data</div>;
    const maxCount = Math.max(...trend.map((t: any) => t.count), 1);
    const W = 100, H = 48;
    const barW = W / trend.length - 2;
    return (
      <div className="mt-2">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-16" preserveAspectRatio="none">
          {trend.map((day: any, i: number) => {
            const x = i * (W / trend.length) + 1;
            const h = (day.count / maxCount) * H;
            const y = H - h;
            const fill = day.critical > 0 ? '#ef4444' : day.severe > 0 ? '#f97316' : day.moderate > 0 ? '#eab308' : '#22c55e';
            return <rect key={i} x={x} y={y} width={barW} height={h} fill={fill} rx="1" opacity="0.8" />;
          })}
        </svg>
        <div className="flex justify-between mt-1">
          {trend.map((day: any, i: number) => (
            <span key={i} className="text-xs text-gray-400 leading-none" style={{ width: `${100 / trend.length}%`, textAlign: 'center' }}>
              {new Date(day.date).toLocaleDateString('en-IN', { weekday: 'short' }).slice(0, 2)}
            </span>
          ))}
        </div>
      </div>
    );
  }
=======
const SEVERITY_BADGE: Record<string, string> = {
  mild:     'bg-green-100 text-green-700',
  moderate: 'bg-yellow-100 text-yellow-700',
  severe:   'bg-orange-100 text-orange-700',
  critical: 'bg-red-100 text-red-700 animate-pulse',
};

function StatCard({ icon, label, value, sub, accent }: { icon: React.ReactNode; label: string; value: number | string; sub?: string; accent?: string }) {
  return (
    <div className={cn('bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-4 flex items-center gap-3', accent)}>
      <div className="w-10 h-10 rounded-lg bg-gray-50 dark:bg-gray-800 flex items-center justify-center shrink-0">{icon}</div>
      <div>
        <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
        <p className="text-xl font-bold text-gray-900 dark:text-white">{value}</p>
        {sub && <p className="text-xs text-gray-400">{sub}</p>}
      </div>
    </div>
  );
}

function HealthTrendChart({ data }: { data: { label: string; count: number }[] }) {
  if (!data?.length) return <p className="text-sm text-gray-400 p-4 text-center">No trend data</p>;
  const max = Math.max(...data.map(d => d.count), 1);
  const W = 480, H = 100, pad = 32;
  const pts = data.map((d, i) => {
    const x = pad + (i / (data.length - 1 || 1)) * (W - 2 * pad);
    const y = H - pad - ((d.count / max) * (H - 2 * pad));
    return { x, y, ...d };
  });
  const pathD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H + 20}`} className="w-full h-28">
      <defs>
        <linearGradient id="hcc-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#176B4A" stopOpacity="0.15" />
          <stop offset="100%" stopColor="#176B4A" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${pathD} L ${pts[pts.length-1].x} ${H - pad} L ${pts[0].x} ${H - pad} Z`} fill="url(#hcc-grad)" />
      <path d={pathD} fill="none" stroke="#176B4A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {pts.map((p) => (
        <g key={p.label}>
          <circle cx={p.x} cy={p.y} r={3} fill="#176B4A" />
          <text x={p.x} y={H + 14} textAnchor="middle" fontSize="9" fill="#9CA3AF">{p.label}</text>
        </g>
      ))}
    </svg>
  );
}

interface Props { initialData?: any }

export function HealthCommandCentre({ initialData }: Props) {
  const qc = useQueryClient();
  const [showObsModal, setShowObsModal] = useState(false);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [confirmDose, setConfirmDose] = useState<any>(null);

  const { data, isLoading, refetch, dataUpdatedAt } = useQuery({
    queryKey: ['health-dashboard'],
    queryFn: () => apiCall<any>('/api/v1/health/dashboard'),
    initialData,
    refetchInterval: 60000,
  });

  const skipMutation = useMutation({
    mutationFn: (doseId: string) => apiCall(`/api/v1/schedules/doses/${doseId}/skip`, { method: 'PATCH', body: JSON.stringify({ reason: 'Skipped from dashboard' }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['health-dashboard'] }),
  });

  const d = data?.data ?? data ?? {};
  const alerts: any[]       = d.urgent_alerts        ?? d.urgentAlerts        ?? [];
  const dueToday: any[]     = d.medicines_due         ?? d.medicinesDue         ?? d.doses_due ?? [];
  const missed: any[]       = d.missed_doses          ?? d.missedDoses          ?? [];
  const treatments: any[]   = d.active_treatments     ?? d.activeTreatments     ?? [];
  const vaccinations: any[] = d.upcoming_vaccinations ?? d.upcomingVaccinations ?? [];
  const observations: any[] = d.todays_observations   ?? d.todaysObservations   ?? [];
  const trend: any[]        = d.observation_trend     ?? d.observationTrend     ?? [];

  const updatedStr = dataUpdatedAt ? new Date(dataUpdatedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '—';
>>>>>>> feature/journal-photos-eartag

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <HeartPulse className="w-6 h-6 text-red-500" />
            Health Command Centre
          </h1>
<<<<<<< HEAD
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Farm animal health overview \u00b7 auto-refresh every 60s</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={() => refetch()} disabled={isLoading}
            className="flex items-center gap-1.5 px-3 py-2 text-sm text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg">
            <RefreshCw className={cn('w-4 h-4', isLoading && 'animate-spin')} /> Refresh
          </button>
          <button onClick={() => setShowScheduleModal(true)}
            className="flex items-center gap-1.5 px-3 py-2 text-sm text-white bg-[#176B4A] hover:bg-green-700 rounded-lg">
            <Syringe className="w-4 h-4" /> New Schedule
          </button>
          <button onClick={() => setShowObsModal(true)}
            className="flex items-center gap-1.5 px-3 py-2 text-sm text-white bg-red-600 hover:bg-red-700 rounded-lg">
            <Plus className="w-4 h-4" /> Record Symptom
=======
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Live farm health overview · auto-refreshes every 60 s · Last: {updatedStr}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={() => refetch()} className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg">
            <RefreshCw className={cn('w-3.5 h-3.5', isLoading && 'animate-spin')} /> Refresh
          </button>
          <button onClick={() => setShowScheduleModal(true)} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#176B4A] hover:bg-green-700 rounded-lg">
            <Plus className="w-3.5 h-3.5" /> New Schedule
          </button>
          <button onClick={() => setShowObsModal(true)} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#142B45] hover:bg-blue-900 rounded-lg">
            <Activity className="w-3.5 h-3.5" /> Record Observation
>>>>>>> feature/journal-photos-eartag
          </button>
        </div>
      </div>

      {/* Stats row */}
<<<<<<< HEAD
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Cows Awaiting Vet', value: stats.cows_awaiting_vet ?? 0, icon: <Stethoscope className="w-5 h-5" />, color: stats.cows_awaiting_vet ? 'bg-red-50 border-red-200 text-red-700' : 'bg-gray-50 border-gray-200 text-gray-600' },
          { label: 'Medicines Due Today', value: stats.medicines_due_today ?? 0, icon: <Syringe className="w-5 h-5" />, color: 'bg-amber-50 border-amber-200 text-amber-700' },
          { label: 'Missed Doses (7d)', value: stats.missed_doses_7days ?? 0, icon: <AlertTriangle className="w-5 h-5" />, color: stats.missed_doses_7days ? 'bg-red-50 border-red-200 text-red-700' : 'bg-gray-50 border-gray-200 text-gray-600' },
          { label: 'Active Treatments', value: stats.active_treatments ?? 0, icon: <Activity className="w-5 h-5" />, color: 'bg-green-50 border-green-200 text-green-700' },
        ].map(({ label, value, icon, color }) => (
          <div key={label} className={cn('rounded-xl border p-4 flex items-start gap-3', color)}>
            <div className="p-2 rounded-lg bg-white/60 dark:bg-white/10">{icon}</div>
            <div><p className="text-2xl font-bold leading-none">{value}</p><p className="text-xs opacity-80 mt-1 leading-tight">{label}</p></div>
          </div>
        ))}
      </div>

      {/* Main 2-col grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* LEFT */}
        <div className="space-y-6">
          {/* Urgent Alerts */}
          <section className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
            <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
              <h2 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-500" />
                Urgent Alerts
                {urgentAlerts.length > 0 && <span className="text-xs px-1.5 py-0.5 rounded-full bg-red-100 text-red-700 font-bold">{urgentAlerts.length}</span>}
              </h2>
              <Link href="/health/observations" className="text-xs text-[#176B4A] hover:underline flex items-center gap-1">
                View all <ChevronRight className="w-3 h-3" />
              </Link>
            </div>
            {urgentAlerts.length === 0 ? (
              <div className="p-8 text-center"><CheckCircle2 className="w-10 h-10 text-green-200 mx-auto mb-2" /><p className="text-sm text-gray-400">No urgent alerts</p></div>
            ) : (
              <div className="divide-y divide-gray-50 dark:divide-gray-800">
                {urgentAlerts.map((alert: any) => {
                  const sev = severityConfig[alert.severity] ?? severityConfig.moderate;
                  const isCritical = alert.severity === 'critical';
                  return (
                    <div key={alert.id} className={cn('p-4 border-l-4', isCritical ? 'border-red-500 bg-red-50' : 'border-orange-400 bg-orange-50')}>
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center text-xl">\ud83d\udc04</div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <Link href={`/dairy/cows/${alert.entity_id}`} className="text-sm font-semibold text-gray-900 hover:underline">{alert.entity_name ?? 'Unknown'}</Link>
                            <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', sev.className)}>
                              {isCritical && <span className="inline-block w-1.5 h-1.5 rounded-full bg-red-500 mr-1 animate-pulse align-middle" />}
                              {sev.label}
                            </span>
                          </div>
                          <p className="text-sm text-gray-700 mt-0.5">{alert.symptom}</p>
                        </div>
                        <a href="tel:" className="px-2.5 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg">Contact Vet</a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Medicines Due */}
          <section className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
            <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
              <h2 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <Syringe className="w-4 h-4 text-amber-500" /> Medicines Due Today
                {dueToday.length > 0 && <span className="text-xs px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 font-bold">{dueToday.length}</span>}
              </h2>
            </div>
            {dueToday.length === 0 ? (
              <div className="p-8 text-center"><CheckCircle2 className="w-10 h-10 text-green-200 mx-auto mb-2" /><p className="text-sm text-gray-400">All doses given for today</p></div>
            ) : (
              <div className="divide-y divide-gray-50">
                {dueToday.map((dose: any) => {
                  const isOverdue = dose.scheduled_time && new Date(dose.scheduled_time) < new Date();
                  return (
                    <div key={dose.id} className={cn('p-4 border-l-4', isOverdue ? 'border-red-400 bg-red-50' : 'border-amber-400 bg-amber-50')}>
                      <div className="flex items-center gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-gray-900">{dose.entity_name ?? 'Unknown'}</span>
                            {isOverdue && <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700">Overdue</span>}
                          </div>
                          <p className="text-sm text-gray-700">{dose.medicine_name}</p>
                          <p className="text-xs text-gray-400 flex items-center gap-1 mt-0.5">
                            <Clock className="w-3 h-3" /> {dose.scheduled_time ? formatTime(dose.scheduled_time) : '\u2014'} \u00b7 {dose.dose_amount} {dose.dose_unit}
                          </p>
                        </div>
                        <div className="flex gap-1.5">
                          <button onClick={() => setConfirmDose(dose)} className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-green-600 hover:bg-green-700 rounded-lg">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Give
                          </button>
                          <button onClick={() => skipDoseMutation.mutate(dose.id)} className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg">
                            <SkipForward className="w-3.5 h-3.5" /> Skip
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Missed */}
          {missed.length > 0 && (
            <section className="bg-white dark:bg-gray-900 rounded-xl border border-red-200">
              <div className="p-4 border-b border-red-100 bg-red-50">
                <h2 className="text-sm font-semibold text-red-800 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-500" /> Missed Doses (Last 7d)
                  <span className="text-xs px-1.5 py-0.5 rounded-full bg-red-100 text-red-700 font-bold">{missed.length}</span>
                </h2>
              </div>
              <div className="divide-y divide-red-50">
                {missed.map((dose: any) => (
                  <div key={dose.id} className="p-4 border-l-4 border-red-500">
                    <div className="flex items-center gap-3">
                      <div className="flex-1"><span className="text-sm font-semibold">{dose.entity_name}</span><p className="text-sm text-gray-700">{dose.medicine_name}</p></div>
                      <button onClick={() => setConfirmDose({ ...dose, isMissed: true })} className="px-2.5 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg">Mark Given</button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* RIGHT */}
        <div className="space-y-6">
          {/* Active Treatments */}
          <section className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
            <div className="p-4 border-b border-gray-100 dark:border-gray-800">
              <h2 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-green-500" /> Active Treatments
                {activeTreatments.length > 0 && <span className="text-xs px-1.5 py-0.5 rounded-full bg-green-100 text-green-700 font-bold">{activeTreatments.length}</span>}
              </h2>
            </div>
            {activeTreatments.length === 0 ? (
              <div className="p-8 text-center"><FlaskConical className="w-10 h-10 text-gray-200 mx-auto mb-2" /><p className="text-sm text-gray-400">No active treatments</p></div>
            ) : (
              <div className="divide-y divide-gray-50">
                {activeTreatments.map((tx: any) => {
                  const given = tx.doses_given ?? 0; const total = tx.total_doses ?? 1;
                  const pct = Math.round((given / Math.max(total, 1)) * 100);
                  return (
                    <div key={tx.id} className="p-4 border-l-4 border-green-400 bg-green-50">
                      <Link href={`/dairy/cows/${tx.entity_id}`} className="text-sm font-semibold text-gray-900 hover:underline">{tx.entity_name ?? 'Unknown'}</Link>
                      <p className="text-sm text-gray-700">{tx.medicine_name}</p>
                      <p className="text-xs text-gray-400 mt-0.5">{tx.dose_amount} {tx.dose_unit} \u00b7 {tx.schedule_type}</p>
                      <div className="mt-2">
                        <div className="flex justify-between text-xs text-gray-500 mb-1">
                          <span>{given}/{total} doses given</span>
                          {tx.days_remaining != null && <span>{tx.days_remaining}d remaining</span>}
                        </div>
                        <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                          <div className="h-full bg-green-500 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Upcoming */}
          <section className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
            <div className="p-4 border-b border-gray-100 dark:border-gray-800">
              <h2 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2"><Calendar className="w-4 h-4 text-blue-500" /> Upcoming (Next 14 days)</h2>
            </div>
            {upcoming.length === 0 ? (
              <div className="p-8 text-center"><Calendar className="w-10 h-10 text-gray-200 mx-auto mb-2" /><p className="text-sm text-gray-400">Nothing scheduled</p></div>
            ) : (
              <div className="divide-y divide-gray-50">
                {upcoming.map((item: any) => {
                  const days = item.due_date ? daysUntil(item.due_date) : null;
                  const urgColor = days != null && days <= 2 ? 'text-red-600 bg-red-50' : days != null && days <= 5 ? 'text-orange-600 bg-orange-50' : 'text-blue-600 bg-blue-50';
                  return (
                    <div key={item.id} className="p-4 flex items-center gap-3">
                      <div className="flex-1">
                        <span className="text-sm font-semibold text-gray-900">{item.entity_name ?? 'Unknown'}</span>
                        <p className="text-sm text-gray-700">{item.type ?? item.medicine_name}</p>
                        <p className="text-xs text-gray-400 mt-0.5">{item.due_date ? formatDate(item.due_date) : '\u2014'}</p>
                      </div>
                      {days != null && (
                        <span className={cn('text-xs px-2.5 py-1 rounded-lg font-semibold', urgColor)}>
                          {days === 0 ? 'Today' : days < 0 ? `${Math.abs(days)}d overdue` : `${days}d`}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Today's Observations */}
          <section className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
            <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
              <h2 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <Eye className="w-4 h-4 text-purple-500" /> Today's Observations
                {todayObs.length > 0 && <span className="text-xs px-1.5 py-0.5 rounded-full bg-purple-100 text-purple-700 font-bold">{todayObs.length}</span>}
              </h2>
              <button onClick={() => setShowObsModal(true)} className="text-xs text-[#176B4A] hover:underline flex items-center gap-1"><Plus className="w-3 h-3" /> Record</button>
            </div>
            {todayObs.length === 0 ? (
              <div className="p-8 text-center"><Eye className="w-10 h-10 text-gray-200 mx-auto mb-2" /><p className="text-sm text-gray-400">No observations today</p></div>
            ) : (
              <div className="divide-y divide-gray-50">
                {todayObs.map((obs: any) => {
                  const sev = severityConfig[obs.severity] ?? severityConfig.mild;
                  return (
                    <div key={obs.id} className="p-4 flex items-start gap-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-gray-900">{obs.entity_name ?? 'Unknown'}</span>
                          <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', sev.className)}>{sev.label}</span>
                          {obs.symptom && <span className="text-xs px-2 py-0.5 rounded-full bg-purple-100 text-purple-700">{obs.symptom}</span>}
                        </div>
                        <div className="flex items-center gap-3 mt-0.5 text-xs text-gray-400">
                          {obs.temperature_c && <span className="flex items-center gap-1"><Thermometer className="w-3 h-3" />{obs.temperature_c}\u00b0C</span>}
                          {obs.observed_by && <span>By {obs.observed_by}</span>}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Health Trend */}
          <section className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
            <div className="p-4 border-b border-gray-100 dark:border-gray-800">
              <h2 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2"><Activity className="w-4 h-4 text-indigo-500" /> Health Trend (Last 7 days)</h2>
            </div>
            <div className="p-4">
              <HealthTrendChart />
              <div className="flex items-center gap-4 mt-3 flex-wrap">
                {[{ color: 'bg-green-500', label: 'Mild' }, { color: 'bg-yellow-400', label: 'Moderate' }, { color: 'bg-orange-500', label: 'Severe' }, { color: 'bg-red-500', label: 'Critical' }].map(l => (
                  <div key={l.label} className="flex items-center gap-1.5"><div className={cn('w-2.5 h-2.5 rounded-sm', l.color)} /><span className="text-xs text-gray-500">{l.label}</span></div>
                ))}
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Modals */}
      {showObsModal && (
        <RecordObservationModal onClose={() => { setShowObsModal(false); qc.invalidateQueries({ queryKey: ['health-dashboard'] }); }} />
      )}
      {showScheduleModal && (
        <CreateScheduleModal onClose={() => { setShowScheduleModal(false); qc.invalidateQueries({ queryKey: ['health-dashboard'] }); }} />
      )}
      {confirmDose && (
        <ConfirmDoseModal
          doseId={confirmDose.id} medicineName={confirmDose.medicine_name}
          scheduledTime={confirmDose.scheduled_time} doseAmount={confirmDose.dose_amount ?? 1}
          doseUnit={confirmDose.dose_unit ?? 'ml'} entityName={confirmDose.entity_name}
=======
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard icon={<Bell className="w-5 h-5 text-red-500" />}  label="Urgent Alerts"    value={alerts.length}      />
        <StatCard icon={<Pill className="w-5 h-5 text-amber-500" />} label="Doses Due Today"  value={dueToday.length}    />
        <StatCard icon={<XCircle className="w-5 h-5 text-orange-500" />} label="Missed Doses" value={missed.length}      />
        <StatCard icon={<CheckCircle className="w-5 h-5 text-green-500" />} label="Active Treatments" value={treatments.length} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* ── 1. Urgent Alerts ── */}
        <section className="bg-white dark:bg-gray-900 rounded-xl border border-red-100 dark:border-red-900/30">
          <div className="flex items-center justify-between p-4 border-b border-red-50 dark:border-red-900/20">
            <h2 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-500" /> Urgent Alerts
            </h2>
            <Link href="/health/observations?severity=critical" className="text-xs text-gray-400 hover:text-red-600 flex items-center gap-1">View all <ChevronRight className="w-3 h-3" /></Link>
          </div>
          {alerts.length === 0 ? (
            <div className="p-6 text-center text-sm text-gray-400">No urgent alerts 🎉</div>
          ) : (
            <ul className="divide-y divide-red-50 dark:divide-gray-800 max-h-56 overflow-y-auto">
              {alerts.map((a: any, i) => (
                <li key={a.id ?? i} className="px-4 py-3 flex items-start gap-3">
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse mt-1.5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{a.entity_name ?? a.entityName ?? a.name ?? '—'}</p>
                    <p className="text-xs text-gray-500">{a.symptom ?? a.message ?? '—'}</p>
                    <p className="text-xs text-red-600 font-medium mt-0.5">Contact veterinarian immediately</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* ── 2. Medicines Due ── */}
        <section className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
          <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
            <h2 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
              <Pill className="w-4 h-4 text-amber-500" /> Medicines Due Today
            </h2>
          </div>
          {dueToday.length === 0 ? (
            <div className="p-6 text-center text-sm text-gray-400">No doses pending today</div>
          ) : (
            <ul className="divide-y divide-gray-50 dark:divide-gray-800 max-h-56 overflow-y-auto">
              {dueToday.map((dose: any, i) => (
                <li key={dose.id ?? i} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{dose.medicine_name ?? dose.medicineName ?? '—'}</p>
                    <p className="text-xs text-gray-500">{dose.entity_name ?? dose.entityName ?? '—'} · {dose.scheduled_time ?? dose.scheduledTime ?? '—'}</p>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <button onClick={() => setConfirmDose(dose)}
                      className="px-2 py-1 text-xs font-medium text-white bg-[#176B4A] hover:bg-green-700 rounded-lg">Give</button>
                    <button onClick={() => skipMutation.mutate(dose.id)}
                      className="px-2 py-1 text-xs font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg">Skip</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* ── 3. Missed Doses ── */}
        <section className="bg-white dark:bg-gray-900 rounded-xl border border-orange-100 dark:border-orange-900/30">
          <div className="p-4 border-b border-orange-50 dark:border-orange-900/20">
            <h2 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
              <XCircle className="w-4 h-4 text-orange-500" /> Missed Doses
            </h2>
          </div>
          {missed.length === 0 ? (
            <div className="p-6 text-center text-sm text-gray-400">No missed doses 🎉</div>
          ) : (
            <ul className="divide-y divide-orange-50 dark:divide-gray-800 max-h-48 overflow-y-auto">
              {missed.map((dose: any, i) => (
                <li key={dose.id ?? i} className="px-4 py-3">
                  <p className="text-sm font-medium text-gray-900 dark:text-white">{dose.medicine_name ?? dose.medicineName ?? '—'}</p>
                  <p className="text-xs text-gray-500">{dose.entity_name ?? dose.entityName ?? '—'} · missed {dose.scheduled_date ?? dose.scheduledDate ?? '—'}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* ── 4. Active Treatments ── */}
        <section className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
          <div className="p-4 border-b border-gray-100 dark:border-gray-800">
            <h2 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-blue-500" /> Active Treatments
            </h2>
          </div>
          {treatments.length === 0 ? (
            <div className="p-6 text-center text-sm text-gray-400">No active treatments</div>
          ) : (
            <ul className="divide-y divide-gray-50 dark:divide-gray-800 max-h-48 overflow-y-auto">
              {treatments.map((t: any, i) => (
                <li key={t.id ?? i} className="px-4 py-3">
                  <p className="text-sm font-medium text-gray-900 dark:text-white">{t.medicine_name ?? t.medicineName ?? t.name ?? '—'}</p>
                  <p className="text-xs text-gray-500">{t.entity_name ?? t.entityName ?? '—'} · {t.start_date ?? t.startDate ?? '—'}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* ── 5. Upcoming Vaccinations ── */}
        <section className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
          <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
            <h2 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
              <Syringe className="w-4 h-4 text-purple-500" /> Upcoming Vaccinations
            </h2>
          </div>
          {vaccinations.length === 0 ? (
            <div className="p-6 text-center text-sm text-gray-400">No upcoming vaccinations</div>
          ) : (
            <ul className="divide-y divide-gray-50 dark:divide-gray-800 max-h-48 overflow-y-auto">
              {vaccinations.map((v: any, i) => (
                <li key={v.id ?? i} className="px-4 py-3 flex items-center gap-3">
                  <Calendar className="w-4 h-4 text-purple-400 shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-gray-900 dark:text-white">{v.medicine_name ?? v.medicineName ?? v.name ?? '—'}</p>
                    <p className="text-xs text-gray-500">{v.entity_name ?? v.entityName ?? '—'} · due {v.due_date ?? v.dueDate ?? '—'}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* ── 6. Today's Observations ── */}
        <section className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
          <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
            <h2 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
              <Thermometer className="w-4 h-4 text-teal-500" /> Today's Observations
            </h2>
            <Link href="/health/observations" className="text-xs text-gray-400 hover:text-teal-600 flex items-center gap-1">All <ChevronRight className="w-3 h-3" /></Link>
          </div>
          {observations.length === 0 ? (
            <div className="p-6 text-center">
              <p className="text-sm text-gray-400 mb-2">No observations recorded today</p>
              <button onClick={() => setShowObsModal(true)} className="text-xs text-[#176B4A] hover:underline">Record first observation</button>
            </div>
          ) : (
            <ul className="divide-y divide-gray-50 dark:divide-gray-800 max-h-48 overflow-y-auto">
              {observations.map((obs: any, i) => (
                <li key={obs.id ?? i} className="px-4 py-3 flex items-center gap-3">
                  <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium shrink-0', SEVERITY_BADGE[obs.severity] ?? 'bg-gray-100 text-gray-600')}>
                    {obs.severity}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{obs.entity_name ?? obs.entityName ?? '—'}</p>
                    <p className="text-xs text-gray-500">{obs.symptom ?? '—'}</p>
                  </div>
                  {obs.severity === 'critical' && (
                    <span className="text-xs text-red-600 font-medium shrink-0">Contact vet</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* ── 7. Health Trend Chart ── */}
      <section className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#176B4A]" /> Observation Trend (last 14 days)
          </h2>
        </div>
        <HealthTrendChart data={trend} />
      </section>

      {/* Modals */}
      {showObsModal && <RecordObservationModal onClose={() => { setShowObsModal(false); qc.invalidateQueries({ queryKey: ['health-dashboard'] }); }} />}
      {showScheduleModal && <CreateScheduleModal onClose={() => { setShowScheduleModal(false); qc.invalidateQueries({ queryKey: ['health-dashboard'] }); }} />}
      {confirmDose && (
        <ConfirmDoseModal
          doseId={confirmDose.id}
          medicineName={confirmDose.medicine_name ?? confirmDose.medicineName ?? ''}
          scheduledTime={confirmDose.scheduled_time ?? confirmDose.scheduledTime ?? ''}
          doseAmount={confirmDose.dose_amount ?? confirmDose.doseAmount}
          doseUnit={confirmDose.dose_unit ?? confirmDose.doseUnit}
          entityName={confirmDose.entity_name ?? confirmDose.entityName ?? ''}
>>>>>>> feature/journal-photos-eartag
          onClose={() => { setConfirmDose(null); qc.invalidateQueries({ queryKey: ['health-dashboard'] }); }}
        />
      )}
    </div>
  );
}
