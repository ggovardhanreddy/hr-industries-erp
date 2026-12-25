'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { X, ClipboardList, AlertCircle, Loader2, CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CreateTaskModalProps {
  onClose: () => void;
  onCreated?: () => void;
}

export function CreateTaskModal({ onClose, onCreated }: CreateTaskModalProps) {
  const qc = useQueryClient();

  const [form, setForm] = useState({
    title: '',
    description: '',
    assigned_to: '',
    assigned_dept: '',
    module: '',
    priority: 'medium',
    due_date: '',
    tags: '',
  });

  const [err, setErr] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const mutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      api.post<any>('/api/v1/tasks', payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tasks'] });
      onCreated?.();
      setSuccess(true);
      setTimeout(onClose, 1200);
    },
    onError: (e: Error) => setErr(e.message),
  });

  const handleSubmit = (ev: React.FormEvent) => {
    ev.preventDefault();
    setErr(null);
    if (!form.title.trim()) return setErr('Task title is required');

    const tags = form.tags
      ? form.tags.split(',').map((t) => t.trim()).filter(Boolean)
      : undefined;

    mutation.mutate({
      title: form.title,
      description: form.description || undefined,
      assigned_to: form.assigned_to || undefined,
      assigned_dept: form.assigned_dept || undefined,
      module: form.module || undefined,
      priority: form.priority || 'medium',
      due_date: form.due_date || undefined,
      tags: tags?.length ? tags : undefined,
    });
  };

  const set =
    (key: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm((p) => ({ ...p, [key]: e.target.value }));

  const inputCls =
    'w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#142B45]/30 dark:focus:ring-blue-500/30';
  const labelCls = 'block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1';

  const priorityOptions = [
    { value: 'low',    label: 'Low',    cls: 'bg-green-100 text-green-700' },
    { value: 'medium', label: 'Medium', cls: 'bg-yellow-100 text-yellow-700' },
    { value: 'high',   label: 'High',   cls: 'bg-orange-100 text-orange-700' },
    { value: 'urgent', label: 'Urgent', cls: 'bg-red-100 text-red-700' },
  ];

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white dark:bg-gray-900 rounded-2xl shadow-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-[#142B45] dark:text-blue-300" />
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">New Task</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          >
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {success && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800">
              <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
              <p className="text-sm text-green-700 dark:text-green-400">Task created successfully!</p>
            </div>
          )}
          {err && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              <p className="text-sm text-red-600 dark:text-red-400">{err}</p>
            </div>
          )}

          {/* Title — full width */}
          <div>
            <label className={labelCls}>
              Title <span className="text-red-500">*</span>
            </label>
            <input
              value={form.title}
              onChange={set('title')}
              placeholder="What needs to be done?"
              className={inputCls}
              autoFocus
            />
          </div>

          {/* Description */}
          <div>
            <label className={labelCls}>Description</label>
            <textarea
              value={form.description}
              onChange={set('description')}
              rows={3}
              placeholder="Additional details…"
              className={cn(inputCls, 'resize-none')}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Assigned To */}
            <div>
              <label className={labelCls}>Assigned To</label>
              <input
                value={form.assigned_to}
                onChange={set('assigned_to')}
                placeholder="Employee name or ID"
                className={inputCls}
              />
            </div>

            {/* Department */}
            <div>
              <label className={labelCls}>Department</label>
              <select value={form.assigned_dept} onChange={set('assigned_dept')} className={inputCls}>
                <option value="">Select department</option>
                <option value="dairy">Dairy</option>
                <option value="poultry">Poultry</option>
                <option value="paper">Paper</option>
                <option value="admin">Admin</option>
                <option value="accounts">Accounts</option>
              </select>
            </div>

            {/* Module */}
            <div>
              <label className={labelCls}>Module</label>
              <select value={form.module} onChange={set('module')} className={inputCls}>
                <option value="">Select module</option>
                <option value="dairy">Dairy</option>
                <option value="poultry">Poultry</option>
                <option value="paper">Paper</option>
                <option value="finance">Finance</option>
                <option value="hr">HR</option>
                <option value="admin">Admin</option>
              </select>
            </div>

            {/* Due Date */}
            <div>
              <label className={labelCls}>Due Date</label>
              <input type="date" value={form.due_date} onChange={set('due_date')} className={inputCls} />
            </div>
          </div>

          {/* Priority — visual chips */}
          <div>
            <label className={labelCls}>Priority</label>
            <div className="flex gap-2 flex-wrap mt-1">
              {priorityOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, priority: opt.value }))}
                  className={cn(
                    'px-3 py-1.5 rounded-full text-xs font-medium border-2 transition-all',
                    form.priority === opt.value
                      ? `${opt.cls} border-current`
                      : 'border-gray-200 dark:border-gray-700 text-gray-500 hover:border-gray-300',
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Tags */}
          <div>
            <label className={labelCls}>Tags (comma-separated)</label>
            <input
              value={form.tags}
              onChange={set('tags')}
              placeholder="e.g. urgent, follow-up, procurement"
              className={inputCls}
            />
          </div>
        </form>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 dark:border-gray-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit as never}
            disabled={mutation.isPending || success}
            className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold bg-[#142B45] text-white hover:bg-[#1a3659] disabled:opacity-60 transition-colors"
          >
            {mutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
            Create Task
          </button>
        </div>
      </div>
    </div>
  );
}
