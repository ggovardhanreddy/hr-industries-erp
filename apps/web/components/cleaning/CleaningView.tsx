'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { Plus, Sparkles, CheckCircle2, Clock, AlertCircle, Calendar } from 'lucide-react';
import { AddCleaningTaskModal } from './AddCleaningTaskModal';
import { LogCleaningModal } from './LogCleaningModal';

interface CleaningViewProps { initialSummary: any; initialLogs: any[]; }

function TaskLogRow({ log, onComplete }: { log: any; onComplete: (id: string) => void }) {
  const isOverdue = log.status === 'pending' && log.scheduled_time &&
    new Date(\`\${log.date}T\${log.scheduled_time}\`) < new Date();
  return (
    <div className={\`flex items-center justify-between p-3 rounded-lg border \${
      isOverdue ? 'border-red-200 bg-red-50' : 'border-gray-100 bg-white'
    }\`}>
      <div>
        <p className="font-medium text-sm">{log.task_title ?? log.task_type}</p>
        <p className="text-xs text-gray-400">
          {log.entity_label ?? log.entity_type ?? '—'}
          {log.worker_name ? \` · \${log.worker_name}\` : ''}
          {log.scheduled_time ? \` · \${log.scheduled_time}\` : ''}
        </p>
      </div>
      <div className="flex items-center gap-2">
        {log.status === 'completed' ? (
          <span className="flex items-center gap-1 text-xs text-green-600 font-medium">
            <CheckCircle2 className="w-4 h-4" /> Done
          </span>
        ) : isOverdue ? (
          <span className="flex items-center gap-1 text-xs text-red-600 font-medium">
            <AlertCircle className="w-4 h-4" /> Overdue
          </span>
        ) : (
          <span className="flex items-center gap-1 text-xs text-amber-600 font-medium">
            <Clock className="w-4 h-4" /> Pending
          </span>
        )}
        {log.status !== 'completed' && (
          <button onClick={() => onComplete(log.id)}
            className="text-xs px-2 py-1 rounded-lg border font-medium"
            style={{ borderColor: '#176B4A', color: '#176B4A' }}>
            Complete
          </button>
        )}
      </div>
    </div>
  );
}

export function CleaningView({ initialSummary, initialLogs }: CleaningViewProps) {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'today' | 'schedule' | 'history'>('today');
  const [showAddTask, setShowAddTask] = useState(false);
  const [showLog, setShowLog] = useState(false);

  const { data: summary } = useQuery({
    queryKey: ['cleaning', 'summary'],
    queryFn: () => api.get('/api/v1/cleaning/summary'),
    initialData: initialSummary,
  });

  const { data: logsData } = useQuery({
    queryKey: ['cleaning', 'logs', 'today'],
    queryFn: () => api.get('/api/v1/cleaning/logs?date=today'),
    initialData: { data: initialLogs },
  });

  const { data: tasksData } = useQuery({
    queryKey: ['cleaning', 'tasks'],
    queryFn: () => api.get('/api/v1/cleaning/tasks'),
    initialData: { data: [] },
  });

  const { data: historyData } = useQuery({
    queryKey: ['cleaning', 'history'],
    queryFn: () => api.get('/api/v1/cleaning/logs?limit=50'),
    initialData: { data: [] },
  });

  const completeMutation = useMutation({
    mutationFn: (logId: string) =>
      api.patch(\`/api/v1/cleaning/logs/\${logId}\`, { status: 'completed', actual_finish: new Date().toTimeString().slice(0, 5) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['cleaning'] }),
  });

  const logs: any[] = Array.isArray(logsData) ? logsData : (logsData as any)?.data ?? [];
  const tasks: any[] = Array.isArray(tasksData) ? tasksData : (tasksData as any)?.data ?? [];
  const history: any[] = Array.isArray(historyData) ? historyData : (historyData as any)?.data ?? [];

  const overdue = logs.filter((l: any) => l.status === 'pending' && l.scheduled_time &&
    new Date(\`\${l.date}T\${l.scheduled_time}\`) < new Date());
  const pending = logs.filter((l: any) => l.status === 'pending' && !overdue.includes(l));
  const completed = logs.filter((l: any) => l.status === 'completed');

  const fmt = (n: number) => new Intl.NumberFormat('en-IN').format(n);
  const refresh = () => qc.invalidateQueries({ queryKey: ['cleaning'] });

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Sparkles className="w-7 h-7" style={{ color: '#176B4A' }} />
          <h1 className="text-2xl font-bold" style={{ color: '#142B45' }}>Cleaning Module</h1>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowLog(true)}
            className="px-4 py-2 rounded-lg border text-sm font-medium"
            style={{ borderColor: '#142B45', color: '#142B45' }}>
            Log Cleaning
          </button>
          <button onClick={() => setShowAddTask(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-white text-sm font-medium"
            style={{ backgroundColor: '#176B4A' }}>
            <Plus className="w-4 h-4" /> Add Task
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Today's Tasks", value: fmt(logs.length), icon: Calendar, color: '#142B45' },
          { label: 'Completed', value: fmt(completed.length), icon: CheckCircle2, color: '#176B4A' },
          { label: 'Pending', value: fmt(pending.length), icon: Clock, color: '#B45309' },
          { label: 'Overdue', value: fmt(overdue.length), icon: AlertCircle, color: '#DC2626' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-white rounded-xl border p-4 flex items-center gap-3">
            <Icon className="w-6 h-6 flex-shrink-0" style={{ color }} />
            <div>
              <p className="text-xs text-gray-500">{label}</p>
              <p className="text-xl font-bold" style={{ color }}>{value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="flex gap-1 border-b">
        {(['today', 'schedule', 'history'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={\`px-4 py-2 text-sm font-medium capitalize border-b-2 transition-colors \${
              tab === t ? 'border-green-700 text-green-700' : 'border-transparent text-gray-500 hover:text-gray-700'
            }\`}>
            {t === 'today' ? 'Today' : t === 'schedule' ? 'Schedule' : 'History'}
          </button>
        ))}
      </div>

      {tab === 'today' && (
        <div className="space-y-4">
          {overdue.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-red-600 mb-2 flex items-center gap-1">
                <AlertCircle className="w-4 h-4" /> Overdue ({overdue.length})
              </h3>
              <div className="space-y-2">
                {overdue.map((l: any) => <TaskLogRow key={l.id} log={l} onComplete={id => completeMutation.mutate(id)} />)}
              </div>
            </div>
          )}
          {pending.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-amber-600 mb-2 flex items-center gap-1">
                <Clock className="w-4 h-4" /> Pending ({pending.length})
              </h3>
              <div className="space-y-2">
                {pending.map((l: any) => <TaskLogRow key={l.id} log={l} onComplete={id => completeMutation.mutate(id)} />)}
              </div>
            </div>
          )}
          {completed.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-green-600 mb-2 flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4" /> Completed ({completed.length})
              </h3>
              <div className="space-y-2">
                {completed.map((l: any) => <TaskLogRow key={l.id} log={l} onComplete={id => completeMutation.mutate(id)} />)}
              </div>
            </div>
          )}
          {logs.length === 0 && (
            <div className="bg-white rounded-xl border p-12 text-center text-gray-400">No cleaning tasks scheduled for today</div>
          )}
        </div>
      )}

      {tab === 'schedule' && (
        <div className="bg-white rounded-xl border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                <th className="text-left px-4 py-3">Task</th>
                <th className="text-left px-4 py-3">Type</th>
                <th className="text-left px-4 py-3">Recurrence</th>
                <th className="text-left px-4 py-3">Time</th>
                <th className="text-left px-4 py-3">Worker</th>
                <th className="text-center px-4 py-3">Active</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {tasks.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-12 text-gray-400">No tasks configured yet</td></tr>
              ) : tasks.map((task: any) => (
                <tr key={task.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium">{task.title}</td>
                  <td className="px-4 py-3 text-gray-500 capitalize">{task.task_type ?? '—'}</td>
                  <td className="px-4 py-3 capitalize">{task.recurrence ?? 'manual'}</td>
                  <td className="px-4 py-3">{task.scheduled_time ?? '—'}</td>
                  <td className="px-4 py-3 text-gray-500">{task.assigned_worker ?? '—'}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={\`inline-block w-2 h-2 rounded-full \${task.is_active ? 'bg-green-500' : 'bg-gray-300'}\`} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'history' && (
        <div className="bg-white rounded-xl border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                <th className="text-left px-4 py-3">Date</th>
                <th className="text-left px-4 py-3">Task</th>
                <th className="text-left px-4 py-3">Entity</th>
                <th className="text-left px-4 py-3">Worker</th>
                <th className="text-left px-4 py-3">Start</th>
                <th className="text-left px-4 py-3">Finish</th>
                <th className="text-center px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {history.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-12 text-gray-400">No history available</td></tr>
              ) : history.map((h: any) => (
                <tr key={h.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">{new Date(h.date).toLocaleDateString('en-IN')}</td>
                  <td className="px-4 py-3 font-medium">{h.task_title ?? h.task_type}</td>
                  <td className="px-4 py-3 text-gray-500">{h.entity_label ?? '—'}</td>
                  <td className="px-4 py-3">{h.worker_name ?? '—'}</td>
                  <td className="px-4 py-3">{h.actual_start ?? '—'}</td>
                  <td className="px-4 py-3">{h.actual_finish ?? '—'}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={\`text-xs px-2 py-1 rounded-full font-medium \${
                      h.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                    }\`}>{h.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showAddTask && <AddCleaningTaskModal onClose={() => { setShowAddTask(false); refresh(); }} />}
      {showLog && <LogCleaningModal onClose={() => { setShowLog(false); refresh(); }} />}
    </div>
  );
}
