'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { ClipboardList, CheckCircle, Clock, Plus } from 'lucide-react';
import { formatDate, cn, industryConfig } from '@/lib/utils';
import { CreateTaskModal } from '@/components/tasks/CreateTaskModal';

type TaskStatus = 'all' | 'pending' | 'in_progress' | 'completed';

const priorityBadge: Record<string, string> = {
  high:   'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
  medium: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
  low:    'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
};

const statusBadge: Record<string, string> = {
  pending:     'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
  in_progress: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  completed:   'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
};

const statusLabel: Record<string, string> = {
  pending:     'Pending',
  in_progress: 'In Progress',
  completed:   'Completed',
};

const filterTabs: { value: TaskStatus; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
];

export function TasksView() {
  const [activeFilter, setActiveFilter] = useState<TaskStatus>('all');
  const [showCreate, setShowCreate] = useState(false);
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ['tasks'],
    queryFn: () => api.get<any>('/api/v1/tasks'),
  });

  const allTasks: any[] = Array.isArray(data) ? data : (data as any)?.data || [];

  const tasks = activeFilter === 'all'
    ? allTasks
    : allTasks.filter(t => t.status === activeFilter);

  const completeMutation = useMutation({
    mutationFn: (taskId: string) =>
      api.patch<any>(`/api/v1/tasks/${taskId}/complete`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });

  const isOverdue = (task: any) => {
    if (!task.due_time) return false;
    return new Date(task.due_time) < new Date() && task.status !== 'completed';
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <ClipboardList className="w-6 h-6 text-[#142B45] dark:text-blue-300" />
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Pending Works & Activities</h1>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Track and manage daily tasks across all industries
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#142B45] text-white text-sm font-semibold hover:bg-[#1a3659] transition-colors"
        >
          <Plus className="w-4 h-4" />
          New Task
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-1 p-1 bg-gray-100 dark:bg-gray-800 rounded-lg w-fit">
        {filterTabs.map(tab => (
          <button
            key={tab.value}
            onClick={() => setActiveFilter(tab.value)}
            className={cn(
              'px-4 py-1.5 rounded-md text-sm font-medium transition-colors',
              activeFilter === tab.value
                ? 'bg-white dark:bg-gray-900 text-gray-900 dark:text-white shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
            )}
          >
            {tab.label}
            {tab.value !== 'all' && (
              <span className="ml-1.5 text-xs text-gray-400">
                ({allTasks.filter(t => t.status === tab.value).length})
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
        {isLoading ? (
          <div className="p-8 flex justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#142B45]" />
          </div>
        ) : error ? (
          <div className="p-8 text-center text-red-500 text-sm">Failed to load tasks.</div>
        ) : tasks.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-100 dark:border-gray-700">
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Priority</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Task</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Assigned To</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Due</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Industry</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Status</th>
                  <th className="text-center text-xs font-medium text-gray-500 px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                {tasks.map((task: any) => {
                  const overdue = isOverdue(task);
                  const insCfg = task.industry ? industryConfig[task.industry as keyof typeof industryConfig] : null;
                  return (
                    <tr
                      key={task.id}
                      className={cn(
                        'transition-colors',
                        overdue
                          ? 'border-l-2 border-l-red-500 bg-red-50 dark:bg-red-900/10 hover:bg-red-100 dark:hover:bg-red-900/20'
                          : 'hover:bg-gray-50 dark:hover:bg-gray-800/30'
                      )}
                    >
                      <td className="px-4 py-3">
                        <span className={cn(
                          'text-xs px-2 py-0.5 rounded-full font-medium capitalize',
                          priorityBadge[task.priority] ?? 'bg-gray-100 text-gray-600'
                        )}>
                          {task.priority ?? 'normal'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-900 dark:text-white">{task.title}</p>
                        {task.description && (
                          <p className="text-xs text-gray-400 mt-0.5 line-clamp-1">{task.description}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                        {task.assigned_to ?? '—'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {task.due_time ? (
                          <span className={cn(
                            'text-sm flex items-center gap-1',
                            overdue ? 'text-red-600 dark:text-red-400 font-medium' : 'text-gray-500 dark:text-gray-400'
                          )}>
                            <Clock className="w-3.5 h-3.5" />
                            {formatDate(task.due_time)}
                            {overdue && <span className="text-xs">(Overdue)</span>}
                          </span>
                        ) : '—'}
                      </td>
                      <td className="px-4 py-3">
                        {insCfg ? (
                          <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', insCfg.badgeClass)}>
                            {insCfg.label}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400 capitalize">{task.industry ?? '—'}</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn(
                          'text-xs px-2 py-0.5 rounded-full font-medium',
                          statusBadge[task.status] ?? 'bg-gray-100 text-gray-600'
                        )}>
                          {statusLabel[task.status] ?? task.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        {task.status !== 'completed' && (
                          <button
                            onClick={() => completeMutation.mutate(task.id)}
                            disabled={completeMutation.isPending}
                            className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-md bg-green-50 hover:bg-green-100 dark:bg-green-900/20 dark:hover:bg-green-900/30 text-green-700 dark:text-green-400 font-medium transition-colors disabled:opacity-50"
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                            Complete
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center">
            <ClipboardList className="w-10 h-10 text-gray-200 dark:text-gray-700 mx-auto mb-3" />
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {activeFilter !== 'all' ? `No ${activeFilter.replace('_', ' ')} tasks.` : 'No tasks found.'}
            </p>
          </div>
        )}
      </div>

      {showCreate && (
        <CreateTaskModal onClose={() => setShowCreate(false)} />
      )}
    </div>
  );
}
