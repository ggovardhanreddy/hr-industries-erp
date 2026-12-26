export const runtime = 'edge';

import { serverApi, getServerUser, isMissing, ApiError } from '@/lib/api/server';
import { LoadFailure } from '@/components/shared/LoadFailure';
import { redirect, notFound } from 'next/navigation';
import type { Metadata } from 'next';
import Link from 'next/link';
import { formatDate, formatDateTime, formatCurrency, cn } from '@/lib/utils';
import { ChevronLeft, Factory, Calendar, MapPin, User, Wrench, TrendingUp } from 'lucide-react';

export const metadata: Metadata = { title: 'Machine Details – Paper Industry' };

interface PageProps {
  params: Promise<{ id: string }>;
}

const machineStatusBadge: Record<string, string> = {
  active: 'bg-green-100 text-green-800',
  idle: 'bg-yellow-100 text-yellow-800',
  maintenance: 'bg-orange-100 text-orange-800',
  breakdown: 'bg-red-100 text-red-800',
};

const eventTypeBadge: Record<string, string> = {
  breakdown: 'bg-red-100 text-red-800',
  scheduled: 'bg-green-100 text-green-800',
  repair: 'bg-yellow-100 text-yellow-800',
  inspection: 'bg-blue-100 text-blue-800',
};

export default async function MachineDetailPage({ params }: PageProps) {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');

  const { id } = await params;

  let machine: any, productionData: any, maintenanceData: any;

  try {
    [machine, productionData, maintenanceData] = await Promise.all([
      serverApi<any>(`/api/v1/paper/machines/${id}`),
      serverApi<any>(`/api/v1/paper/machines/${id}/production`),
      serverApi<any>(`/api/v1/paper/machines/${id}/maintenance`),
    ]);
  } catch (err: any) {
    if (isMissing(err)) notFound();
    return <LoadFailure what="machine" reason={err instanceof ApiError ? `${err.status} ${err.message}` : String(err?.message ?? err)} backHref="/paper" backLabel="Back to Paper" />;
  }

  const machineInfo = machine?.data ?? machine ?? {};
  const production: any[] = productionData?.data ?? [];
  const maintenance: any[] = maintenanceData?.data ?? [];

  const totalOutput = production.reduce((sum, r) => sum + (r.actual_output ?? 0), 0);
  const totalWastage = production.reduce((sum, r) => sum + (r.wastage ?? 0), 0);
  const totalMaintenanceCost = maintenance.reduce((sum, r) => sum + (r.cost ?? 0), 0);
  const breakdownCount = maintenance.filter(r => r.event_type === 'breakdown').length;

  return (
    <div className="p-6 space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
        <Link href="/paper" className="hover:text-[#176B4A] dark:hover:text-emerald-300 transition-colors">Paper Industry</Link>
        <span>/</span>
        <span className="text-gray-900 dark:text-white font-medium">{machineInfo.machine_name ?? id}</span>
      </div>

      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/paper"
            className="p-2 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
          >
            <ChevronLeft className="w-4 h-4 text-gray-600 dark:text-gray-300" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <Factory className="w-5 h-5 text-emerald-500" />
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">{machineInfo.machine_name}</h1>
              {machineInfo.status && (
                <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium capitalize', machineStatusBadge[machineInfo.status] ?? 'bg-gray-100 text-gray-600')}>
                  {machineInfo.status}
                </span>
              )}
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
              ID: <span className="font-mono">{machineInfo.machine_id}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-emerald-100 dark:border-emerald-900/30 p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Total Output</p>
          <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1">{totalOutput.toLocaleString()}</p>
          <p className="text-xs text-gray-400 mt-1">units produced</p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-yellow-100 dark:border-yellow-900/30 p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Total Wastage</p>
          <p className="text-2xl font-bold text-yellow-700 dark:text-yellow-400 mt-1">{totalWastage.toLocaleString()}</p>
          <p className="text-xs text-gray-400 mt-1">units wasted</p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-orange-100 dark:border-orange-900/30 p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Maintenance Cost</p>
          <p className="text-xl font-bold text-orange-700 dark:text-orange-400 mt-1">{formatCurrency(totalMaintenanceCost)}</p>
          <p className="text-xs text-gray-400 mt-1">total spent</p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-red-100 dark:border-red-900/30 p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Breakdowns</p>
          <p className="text-2xl font-bold text-red-600 dark:text-red-400 mt-1">{breakdownCount}</p>
          <p className="text-xs text-gray-400 mt-1">incidents</p>
        </div>
      </div>

      {/* Machine Details */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
        <h2 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Machine Information</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-y-4 gap-x-6 text-sm">
          <div className="flex items-start gap-2">
            <Factory className="w-4 h-4 text-gray-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400">Manufacturer</p>
              <p className="font-medium text-gray-900 dark:text-white mt-0.5">{machineInfo.manufacturer ?? '—'}</p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <Wrench className="w-4 h-4 text-gray-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400">Model / Serial</p>
              <p className="font-medium text-gray-900 dark:text-white mt-0.5">
                {machineInfo.model ?? '—'} {machineInfo.serial_number ? `(${machineInfo.serial_number})` : ''}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <Calendar className="w-4 h-4 text-gray-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400">Installation Date</p>
              <p className="font-medium text-gray-900 dark:text-white mt-0.5">
                {machineInfo.installation_date ? formatDate(machineInfo.installation_date) : '—'}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <MapPin className="w-4 h-4 text-gray-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400">Location / Department</p>
              <p className="font-medium text-gray-900 dark:text-white mt-0.5">
                {machineInfo.location ?? '—'} {machineInfo.department ? `– ${machineInfo.department}` : ''}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <User className="w-4 h-4 text-gray-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400">Operator</p>
              <p className="font-medium text-gray-900 dark:text-white mt-0.5">{machineInfo.operator_name ?? '—'}</p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <TrendingUp className="w-4 h-4 text-gray-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400">Purchase Value</p>
              <p className="font-medium text-gray-900 dark:text-white mt-0.5">
                {machineInfo.purchase_value ? formatCurrency(Number(machineInfo.purchase_value)) : '—'}
              </p>
            </div>
          </div>
        </div>
        {machineInfo.notes && (
          <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-800">
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Notes</p>
            <p className="text-sm text-gray-700 dark:text-gray-300">{machineInfo.notes}</p>
          </div>
        )}
      </div>

      {/* Production Table */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
        <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
          <h2 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            📋 Production Records
            <span className="text-xs font-normal text-gray-400">({production.length})</span>
          </h2>
        </div>
        {production.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-100 dark:border-gray-700">
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Date</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Shift</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Target</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Actual</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Wastage</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Quality</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                {production.map((r: any) => {
                  const eff = r.target_output && r.actual_output && Number(r.target_output) > 0
                    ? Math.round((Number(r.actual_output) / Number(r.target_output)) * 100)
                    : null;
                  return (
                    <tr key={r.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-colors">
                      <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{r.production_date ? formatDate(r.production_date) : '—'}</td>
                      <td className="px-4 py-3 capitalize text-gray-600 dark:text-gray-300">{r.shift ?? '—'}</td>
                      <td className="px-4 py-3 text-right font-mono text-gray-500 dark:text-gray-400">
                        {r.target_output != null ? `${Number(r.target_output).toLocaleString()} ${r.unit ?? ''}` : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-gray-900 dark:text-white">
                        {r.actual_output != null ? `${Number(r.actual_output).toLocaleString()} ${r.unit ?? ''}` : '—'}
                        {eff !== null && (
                          <span className={cn('ml-1.5 text-xs', eff >= 100 ? 'text-green-600' : eff >= 80 ? 'text-yellow-600' : 'text-red-600')}>
                            {eff}%
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-orange-600 dark:text-orange-400">
                        {r.wastage != null ? Number(r.wastage).toLocaleString() : '—'}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-600 dark:text-gray-300">{r.quality_result ?? '—'}</td>
                      <td className="px-4 py-3 text-right font-mono text-gray-700 dark:text-gray-300">
                        {r.production_cost ? formatCurrency(Number(r.production_cost)) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-8 text-center text-sm text-gray-500 dark:text-gray-400">No production records yet</div>
        )}
      </div>

      {/* Maintenance Table */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
        <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
          <h2 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            🔧 Maintenance Records
            <span className="text-xs font-normal text-gray-400">({maintenance.length})</span>
          </h2>
        </div>
        {maintenance.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-100 dark:border-gray-700">
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Type</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Start Time</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">End Time</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Technician</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Reason</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                {maintenance.map((r: any) => (
                  <tr key={r.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-colors">
                    <td className="px-4 py-3">
                      <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium capitalize', eventTypeBadge[r.event_type] ?? 'bg-gray-100 text-gray-600')}>
                        {r.event_type ?? '—'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-600 dark:text-gray-300 whitespace-nowrap">
                      {r.start_time ? formatDateTime(r.start_time) : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">
                      {r.end_time ? formatDateTime(r.end_time) : <span className="italic">ongoing</span>}
                    </td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{r.technician_name ?? '—'}</td>
                    <td className="px-4 py-3 text-xs text-gray-500 dark:text-gray-400 max-w-[200px] truncate">{r.reason ?? '—'}</td>
                    <td className="px-4 py-3 text-right font-mono text-gray-700 dark:text-gray-300">
                      {r.cost ? formatCurrency(Number(r.cost)) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-8 text-center text-sm text-gray-500 dark:text-gray-400">No maintenance records yet</div>
        )}
      </div>
    </div>
  );
}
