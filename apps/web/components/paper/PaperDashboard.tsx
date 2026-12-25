'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import Link from 'next/link';
import { PlusCircle, ChevronRight, Factory } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AddMachineModal } from './AddMachineModal';
import { RecordProductionModal } from './RecordProductionModal';
import { RecordMaintenanceModal } from './RecordMaintenanceModal';

const machineStatusBadge: Record<string, string> = {
  active:      'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
  idle:        'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
  maintenance: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300',
  breakdown:   'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
};

type ProductionTarget = { machineId: string; machineName: string } | null;
type MaintenanceTarget = { machineId: string; machineName: string } | null;

export function PaperDashboard() {
  const [showAddMachine, setShowAddMachine] = useState(false);
  const [productionTarget, setProductionTarget] = useState<ProductionTarget>(null);
  const [maintenanceTarget, setMaintenanceTarget] = useState<MaintenanceTarget>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['paper-machines'],
    queryFn: () => api.get<any>('/api/v1/paper/machines'),
  });

  const machines: any[] = Array.isArray(data) ? data : (data as any)?.data || [];
  const totalMachines = machines.length;
  const activeMachines = machines.filter(m => m.status === 'active').length;
  const idleMachines = machines.filter(m => m.status === 'idle').length;

  return (
    <div className="p-6 space-y-6">
      {/* Modals */}
      {showAddMachine && <AddMachineModal onClose={() => setShowAddMachine(false)} />}
      {productionTarget && (
        <RecordProductionModal
          machineId={productionTarget.machineId}
          machineName={productionTarget.machineName}
          onClose={() => setProductionTarget(null)}
        />
      )}
      {maintenanceTarget && (
        <RecordMaintenanceModal
          machineId={maintenanceTarget.machineId}
          machineName={maintenanceTarget.machineName}
          onClose={() => setMaintenanceTarget(null)}
        />
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-2xl">📤</span>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Paper Industry</h1>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Machine management, production tracking and paper operations
          </p>
        </div>
        <button
          onClick={() => setShowAddMachine(true)}
          className="flex items-center gap-1.5 px-4 py-2 bg-[#142B45] hover:bg-[#1a3658] text-white rounded-lg text-sm font-medium transition-colors"
        >
          <PlusCircle className="w-4 h-4" />
          Add Machine
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-emerald-100 dark:border-emerald-900/30 p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Total Machines</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">
            {isLoading ? '—' : totalMachines}
          </p>
          <p className="text-xs text-gray-400 mt-1">All machines</p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-green-100 dark:border-green-900/30 p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Active Machines</p>
          <p className="text-2xl font-bold text-green-700 dark:text-green-400 mt-1">
            {isLoading ? '—' : activeMachines}
          </p>
          <p className="text-xs text-gray-400 mt-1">Currently running</p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-yellow-100 dark:border-yellow-900/30 p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Idle Machines</p>
          <p className="text-2xl font-bold text-yellow-700 dark:text-yellow-400 mt-1">
            {isLoading ? '—' : idleMachines}
          </p>
          <p className="text-xs text-gray-400 mt-1">Not in production</p>
        </div>
      </div>

      {/* Quick Nav */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { href: '/paper/machines', label: 'Machine Register', icon: '🏭', desc: 'All machines' },
          { href: '/paper/production', label: 'Production Log', icon: '📋', desc: 'Shift records' },
          { href: '/paper/quality', label: 'Quality Control', icon: '✅', desc: 'QC checks' },
          { href: '/paper/expenses', label: 'Paper Expenses', icon: '💰', desc: 'Costs & supplies' },
        ].map(item => (
          <Link
            key={item.href}
            href={item.href}
            className="flex items-center gap-3 p-3 bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 hover:border-emerald-200 dark:hover:border-emerald-800 hover:shadow-sm transition-all"
          >
            <span className="text-2xl">{item.icon}</span>
            <div>
              <p className="text-sm font-medium text-gray-900 dark:text-white">{item.label}</p>
              <p className="text-xs text-gray-400">{item.desc}</p>
            </div>
          </Link>
        ))}
      </div>

      {/* Machine List */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
        <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2">
            <Factory className="w-4 h-4 text-emerald-500" />
            <h3 className="font-semibold text-gray-900 dark:text-white text-sm">Machine List</h3>
          </div>
          <Link href="/paper/machines" className="text-xs text-emerald-600 hover:underline flex items-center gap-1">
            View all <ChevronRight className="w-3 h-3" />
          </Link>
        </div>

        {isLoading ? (
          <div className="p-4 space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="animate-pulse h-10 bg-gray-100 dark:bg-gray-800 rounded" />
            ))}
          </div>
        ) : machines.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-100 dark:border-gray-700">
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Machine Name</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Machine ID</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Manufacturer</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Location</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Operator</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Status</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                {machines.map((machine: any) => (
                  <tr key={machine.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-colors">
                    <td className="px-4 py-3">
                      <Link
                        href={`/paper/machines/${machine.id}`}
                        className="font-medium text-[#142B45] dark:text-emerald-300 hover:underline"
                      >
                        {machine.machine_name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-gray-500 dark:text-gray-400">
                      {machine.machine_id}
                    </td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                      {machine.manufacturer ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-gray-500 dark:text-gray-400">
                      {machine.location ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-gray-500 dark:text-gray-400">
                      {machine.operator_name ?? '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn(
                        'text-xs px-2 py-0.5 rounded-full font-medium capitalize',
                        machineStatusBadge[machine.status] ?? 'bg-gray-100 text-gray-600'
                      )}>
                        {machine.status ?? 'unknown'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setProductionTarget({ machineId: machine.id, machineName: machine.machine_name })}
                          className="px-2.5 py-1 text-xs font-medium rounded-md bg-emerald-100 text-emerald-700 hover:bg-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:hover:bg-emerald-900/50 transition-colors whitespace-nowrap"
                        >
                          📋 Production
                        </button>
                        <button
                          onClick={() => setMaintenanceTarget({ machineId: machine.id, machineName: machine.machine_name })}
                          className="px-2.5 py-1 text-xs font-medium rounded-md bg-orange-100 text-orange-700 hover:bg-orange-200 dark:bg-orange-900/30 dark:text-orange-400 dark:hover:bg-orange-900/50 transition-colors whitespace-nowrap"
                        >
                          🔧 Maintenance
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center">
            <Factory className="w-10 h-10 text-gray-200 dark:text-gray-700 mx-auto mb-3" />
            <p className="text-sm text-gray-500 dark:text-gray-400">No machines registered yet</p>
            <button onClick={() => setShowAddMachine(true)} className="text-xs text-emerald-600 hover:underline mt-2 inline-block">
              Register your first machine
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
