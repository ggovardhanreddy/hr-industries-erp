'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { X, Calendar, AlertCircle, Loader2, CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface MarkAttendanceModalProps {
  empId?: string;
  onClose: () => void;
}

type AttendanceStatus = 'present' | 'absent' | 'half_day' | 'leave';

const statusOptions: { value: AttendanceStatus; label: string; activeCls: string }[] = [
  { value: 'present',  label: '✅ Present',  activeCls: 'border-[#176B4A] bg-[#176B4A]/10 text-[#176B4A] dark:border-green-400 dark:text-green-300' },
  { value: 'absent',   label: '❌ Absent',   activeCls: 'border-red-500 bg-red-50 text-red-700 dark:border-red-400 dark:text-red-300' },
  { value: 'half_day', label: '🌗 Half Day', activeCls: 'border-amber-500 bg-amber-50 text-amber-700 dark:border-amber-400 dark:text-amber-300' },
  { value: 'leave',    label: '🏖️ Leave',    activeCls: 'border-blue-500 bg-blue-50 text-blue-700 dark:border-blue-400 dark:text-blue-300' },
];

export function MarkAttendanceModal({ empId, onClose }: MarkAttendanceModalProps) {
  const qc = useQueryClient();
  const today = new Date().toISOString().slice(0, 10);

  const [form, setForm] = useState({
    emp_id: empId ?? '',
    attendance_date: today,
    status: 'present' as AttendanceStatus,
    notes: '',
  });

  const [err, setErr] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  /* Load employees only if no empId provided */
  const { data: empData } = useQuery({
    queryKey: ['hr-employees-list'],
    queryFn: () => api.get<any>('/api/v1/employees'),
    enabled: !empId,
  });

  const employees: any[] = empId ? [] : (Array.isArray(empData) ? empData : (empData as any)?.data ?? []);

  const mutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      api.post<any>(`/api/v1/employees/${payload.emp_id}/attendance`, {
        date: payload.attendance_date,
        status: payload.status,
        notes: payload.notes,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['hr-attendance'] });
      setSuccess(true);
      setTimeout(onClose, 1300);
    },
    onError: (e: Error) => setErr(e.message),
  });

  const handleSubmit = (ev: React.FormEvent) => {
    ev.preventDefault();
    setErr(null);
    if (!form.emp_id) return setErr('Please select an employee');
    mutation.mutate({
      emp_id: form.emp_id,
      attendance_date: form.attendance_date,
      status: form.status,
      notes: form.notes || undefined,
    });
  };

  const inputCls =
    'w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#142B45]/30 dark:focus:ring-blue-500/30';
  const labelCls = 'block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1';

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-gray-900 rounded-2xl shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#142B45] dark:text-blue-300" />
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">Mark Attendance</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          >
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {success && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800">
              <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
              <p className="text-sm text-green-700 dark:text-green-400">Attendance marked successfully!</p>
            </div>
          )}
          {err && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              <p className="text-sm text-red-600 dark:text-red-400">{err}</p>
            </div>
          )}

          {/* Employee Select — only when no empId prop */}
          {!empId && (
            <div>
              <label className={labelCls}>
                Employee <span className="text-red-500">*</span>
              </label>
              <select
                value={form.emp_id}
                onChange={(e) => setForm((p) => ({ ...p, emp_id: e.target.value }))}
                className={inputCls}
              >
                <option value="">Select employee…</option>
                {employees.map((emp: any) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.full_name} ({emp.emp_id})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Date */}
          <div>
            <label className={labelCls}>Date</label>
            <input
              type="date"
              value={form.attendance_date}
              onChange={(e) => setForm((p) => ({ ...p, attendance_date: e.target.value }))}
              className={inputCls}
            />
          </div>

          {/* Status — visual button group */}
          <div>
            <label className={labelCls}>Status</label>
            <div className="grid grid-cols-2 gap-2 mt-1">
              {statusOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, status: opt.value }))}
                  className={cn(
                    'px-4 py-2.5 rounded-lg border-2 text-sm font-medium transition-all',
                    form.status === opt.value
                      ? opt.activeCls
                      : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-gray-300 dark:hover:border-gray-600',
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className={labelCls}>Notes (optional)</label>
            <input
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              placeholder="e.g. sick leave, personal reason…"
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
            className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold bg-[#176B4A] text-white hover:bg-[#1a7d57] disabled:opacity-60 transition-colors"
          >
            {mutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
            Mark Attendance
          </button>
        </div>
      </div>
    </div>
  );
}
