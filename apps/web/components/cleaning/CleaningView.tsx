'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { Sparkles, PlusCircle, CheckCircle, Clock, AlertTriangle, Calendar } from 'lucide-react';
import { AddCleaningTaskModal } from './AddCleaningTaskModal';
import { LogCleaningModal } from './LogCleaningModal';

type Tab = 'today' | 'schedule' | 'history';

const STATUS_CONFIG: Record<string, { label: string; cls: string }> = {
  pending:     { label: 'Pending',     cls: 'bg-yellow-100 text-yellow-800' },
  in_progress: { label: 'In Progress', cls: 'bg-blue-100 text-blue-800' },
  completed:   { label: 'Completed',   cls: 'bg-green-100 text-green-800' },
  overdue:     { label: 'Overdue',     cls: 'bg-red-100 text-red-800' },
  skipped:     { label: 'Skipped',     cls: 'bg-gray-100 text-gray-600' },
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.pending;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

interface Props {
  initialTodaySummary?: any;
}

export function CleaningView({ initialTodaySummary }: Props) {
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('today');
  const [showAddTask, setShowAddTask] = useState(false);
  const [showLogCleaning, setShowLogCleaning] = useState(false);

  const { data: todayLogs, isLoading: todayLoading } = useQuery({
    queryKey: ['cleaning-today'],
    queryFn: () => api.get<any>('/api/v1/cleaning/logs/today'),
    initialData: initialTodaySummary,
    enabled: tab === 'today',
  });

  const { data: overdueLogs } = useQuery({
    queryKey: ['cleaning-overdue'],
    queryFn: () => api.get<any>('/api/v1/cleaning/logs/overdue'),
    enabled: tab === 'today',
  });

  const { data: tasksData, isLoading: tasksLoading } = useQuery({
    queryKey: ['cleaning-tasks'],
    queryFn: () => api.get<any>('/api/v1/cleaning/tasks'),
    enabled: tab === 'schedule',
  });

  const { data: historyData, isLoading: historyLoading } = useQuery({
    queryKey: ['cleaning-history'],
    queryFn: () => api.get<any>('/api/v1/cleaning/logs'),
    enabled: tab === 'history',
  });

  const completeMutation = useMutation({
    mutationFn: (logId: string) =>
      api.patch<any>(`/api/v1/cleaning/logs/${logId}`, {
        status: 'completed',
        actual_finish: new Date().toTimeString().slice(0, 5),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cleaning-today'] });
      qc.invalidateQueries({ queryKey: ['cleaning-overdue'] });
    },
  });

  const todayArr: any[] = Array.isArray(todayLogs) ? todayLogs : (todayLogs as any)?.logs ?? (todayLogs as any)?.data ?? [];
  const overdueArr: any[] = Array.isArray(overdueLogs) ? overdueLogs : (overdueLogs as any)?.data ?? [];
  const tasks: any[] = Array.isArray(tasksData) ? tasksData : (tasksData as any)?.data ?? [];
  const history: any[] = Array.isArray(historyData) ? historyData : (historyData as any)?.data ?? [];

  const grouped: Record<string, any[]> = {};
  for (const log of todayArr) {
    const s = log.status ?? 'pending';
    if (!grouped[s]) grouped[s] = [];
    grouped[s].push(log);
  }

  const tabs = [
    { id: 'today' as Tab, label: 'Today' },
    { id: 'schedule' as Tab, label: 'Schedule' },
    { id: 'history' as Tab, label: 'History' },
  ];

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Sparkles className="w-6 h-6 text-blue-500" />
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Cleaning Module</h1>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400">Manage shed cleaning schedules and task completion</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowLogCleaning(true)} className="flex items-center gap-1.5 px-3 py-2 border border-blue-500 text-blue-600 rounded-lg text-sm font-medium hover:bg-blue-50 transition-colors">
            <Calendar className="w-4 h-4" /> Log Cleaning
          </button>
          <button onClick={() => setShowAddTask(true)} className="flex items-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors">
            <PlusCircle className="w-4 h-4" /> Add Schedule
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
        <div className="flex border-b border-gray-100 dark:border-gray-800">
          {tabs.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)} className={`px-5 py-3 text-sm font-medium transition-colors border-b-2 ${tab === t.id ? 'border-blue-500 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'today' && (
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {overdueArr.length > 0 && (
              <div className="p-4">
                <div className="flex items-center gap-2 mb-3">
                  <AlertTriangle className="w-4 h-4 text-red-500" />
                  <h3 className="font-semibold text-sm text-red-600">Overdue ({overdueArr.length})</h3>
                </div>
                <div className="space-y-2">
                  {overdueArr.map((log: any) => (
                    <TaskLogRow key={log.id} log={log} onComplete={() => completeMutation.mutate(log.id)} isCompleting={completeMutation.isPending} />
                  ))}
                </div>
              </div>
            )}
            {todayLoading ? (
              <div className="p-6 space-y-3">{[...Array(4)].map((_, i) => <div key={i} className="animate-pulse h-14 bg-gray-100 dark:bg-gray-800 rounded" />)}</div>
            ) : todayArr.length === 0 && overdueArr.length === 0 ? (
              <div className="p-10 text-center">
                <Sparkles className="w-10 h-10 text-gray-200 mx-auto mb-3" />
                <p className="text-sm text-gray-400">No cleaning tasks scheduled for today</p>
              </div>
            ) : (
              Object.entries(grouped).map(([status, logs]) => (
                <div key={status} className="p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <StatusBadge status={status} />
                    <span className="text-xs text-gray-400">({logs.length})</span>
                  </div>
                  <div className="space-y-2">
                    {logs.map((log: any) => (
                      <TaskLogRow key={log.id} log={log} onComplete={() => completeMutation.mutate(log.id)} isCompleting={completeMutation.isPending} />
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'schedule' && (
          <div>
            <div className="flex justify-end p-3 border-b border-gray-100 dark:border-gray-800">
              <button onClick={() => setShowAddTask(true)} className="flex items-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors">
                <PlusCircle className="w-4 h-4" /> Add Schedule
              </button>
            </div>
            <div className="overflow-x-auto">
              {tasksLoading ? (
                <div className="p-6 space-y-3">{[...Array(4)].map((_, i) => <div key={i} className="animate-pulse h-10 bg-gray-100 rounded" />)}</div>
              ) : tasks.length === 0 ? (
                <div className="p-10 text-center"><p className="text-sm text-gray-400">No scheduled cleaning tasks yet</p></div>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left border-b border-gray-100 dark:border-gray-800">
                      <th className="px-4 py-3 text-xs font-medium text-gray-500">Title</th>
                      <th className="px-4 py-3 text-xs font-medium text-gray-500">Type</th>
                      <th className="px-4 py-3 text-xs font-medium text-gray-500">Entity</th>
                      <th className="px-4 py-3 text-xs font-medium text-gray-500">Recurrence</th>
                      <th className="px-4 py-3 text-xs font-medium text-gray-500">Worker</th>
                      <th className="px-4 py-3 text-xs font-medium text-gray-500">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                    {tasks.map((task: any) => (
                      <tr key={task.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                        <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{task.title}</td>
                        <td className="px-4 py-3 text-gray-500">{task.task_type}</td>
                        <td className="px-4 py-3 text-gray-500">{task.entity_label ?? task.entity_type}</td>
                        <td className="px-4 py-3"><span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-700 capitalize">{task.recurrence ?? 'daily'}</span></td>
                        <td className="px-4 py-3 text-gray-500">{task.assigned_worker ?? '—'}</td>
                        <td className="px-4 py-3"><span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${task.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>{task.is_active ? 'Active' : 'Inactive'}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {tab === 'history' && (
          <div className="overflow-x-auto">
            {historyLoading ? (
              <div className="p-6 space-y-3">{[...Array(4)].map((_, i) => <div key={i} className="animate-pulse h-10 bg-gray-100 rounded" />)}</div>
            ) : history.length === 0 ? (
              <div className="p-10 text-center"><p className="text-sm text-gray-400">No cleaning history yet</p></div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left border-b border-gray-100 dark:border-gray-800">
                    <th className="px-4 py-3 text-xs font-medium text-gray-500">Date</th>
                    <th className="px-4 py-3 text-xs font-medium text-gray-500">Type</th>
                    <th className="px-4 py-3 text-xs font-medium text-gray-500">Entity</th>
                    <th className="px-4 py-3 text-xs font-medium text-gray-500">Worker</th>
                    <th className="px-4 py-3 text-xs font-medium text-gray-500">Start</th>
                    <th className="px-4 py-3 text-xs font-medium text-gray-500">Finish</th>
                    <th className="px-4 py-3 text-xs font-medium text-gray-500">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                  {history.map((log: any) => (
                    <tr key={log.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                      <td className="px-4 py-3 text-gray-500">{log.date}</td>
                      <td className="px-4 py-3 text-gray-600">{log.task_type}</td>
                      <td className="px-4 py-3 text-gray-500">{log.entity_label ?? log.entity_type}</td>
                      <td className="px-4 py-3 text-gray-500">{log.worker_name ?? '—'}</td>
                      <td className="px-4 py-3 text-gray-500 font-mono text-xs">{log.actual_start ?? log.scheduled_time ?? '—'}</td>
                      <td className="px-4 py-3 text-gray-500 font-mono text-xs">{log.actual_finish ?? '—'}</td>
                      <td className="px-4 py-3"><StatusBadge status={log.status ?? 'pending'} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {showAddTask && <AddCleaningTaskModal onClose={() => { setShowAddTask(false); qc.invalidateQueries({ queryKey: ['cleaning-tasks'] }); }} />}
      {showLogCleaning && <LogCleaningModal onClose={() => { setShowLogCleaning(false); qc.invalidateQueries({ queryKey: ['cleaning-today'] }); qc.invalidateQueries({ queryKey: ['cleaning-history'] }); }} />}
    </div>
  );
}

function TaskLogRow({ log, onComplete, isCompleting }: { log: any; onComplete: () => void; isCompleting: boolean }) {
  return (
    <div className={`flex items-center justify-between p-3 rounded-lg border ${log.status === 'overdue' ? 'border-red-200 bg-red-50' : log.status === 'completed' ? 'border-green-200 bg-green-50' : 'border-gray-100 bg-white dark:bg-gray-800/50 dark:border-gray-700'}`}>
      <div className="flex items-start gap-3">
        <Sparkles className={`w-4 h-4 mt-0.5 flex-shrink-0 ${log.status === 'completed' ? 'text-green-500' : log.status === 'overdue' ? 'text-red-500' : 'text-blue-400'}`} />
        <div>
          <p className="text-sm font-medium text-gray-900 dark:text-white">{log.task_type ?? log.type}</p>
          <p className="text-xs text-gray-500">{log.entity_label ?? log.entity_type} · Worker: {log.worker_name ?? '—'}</p>
        </div>
      </div>
      <div className="flex items-center gap-3 flex-shrink-0 ml-2">
        {log.scheduled_time && <span className="text-xs text-gray-500 font-mono">{log.scheduled_time}</span>}
        {log.status !== 'completed' && (
          <button onClick={onComplete} disabled={isCompleting} className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white rounded-md transition-colors">
            <CheckCircle className="w-3 h-3" /> Complete
          </button>
        )}
        {log.status && <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_CONFIG[log.status]?.cls ?? 'bg-gray-100 text-gray-600'}`}>{STATUS_CONFIG[log.status]?.label ?? log.status}</span>}
      </div>
    </div>
  );
}
