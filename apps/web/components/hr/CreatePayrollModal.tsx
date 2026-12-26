'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { X, IndianRupee, AlertCircle, Loader2, CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CreatePayrollModalProps {
  onClose: () => void;
}

export function CreatePayrollModal({ onClose }: CreatePayrollModalProps) {
  const qc = useQueryClient();
  const currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM

  const [form, setForm] = useState({
    emp_id: '',
    month: currentMonth,
    working_days: '26',
    present_days: '',
    basic_pay: '',
    deductions: '',
    advances: '',
    net_pay: '0',
    notes: '',
  });

  const [err, setErr] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  /* Load employees for the dropdown */
  const { data: empData } = useQuery({
    queryKey: ['hr-employees-list'],
    queryFn: () => api.get<any>('/api/v1/employees'),
  });

  const employees: any[] = Array.isArray(empData) ? empData : (empData as any)?.data ?? [];

  /* Auto-fill basic pay from selected employee's salary */
  useEffect(() => {
    if (!form.emp_id) return;
    const emp = employees.find((e: any) => e.id === form.emp_id);
    const sal = emp?.base_salary ?? emp?.salary;
    if (sal) {
      setForm((p) => ({ ...p, basic_pay: String(sal) }));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.emp_id]);

  /* Auto-calculate net pay */
  useEffect(() => {
    const basic = Number(form.basic_pay) || 0;
    const ded = Number(form.deductions) || 0;
    const adv = Number(form.advances) || 0;
    const net = Math.max(0, basic - ded - adv);
    setForm((p) => ({ ...p, net_pay: String(net) }));
  }, [form.basic_pay, form.deductions, form.advances]);

  const mutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      api.post<any>(`/api/v1/employees/${payload.emp_id}/salary`, {
        payment_month: payload.month,
        payment_date: new Date().toISOString().slice(0, 10),
        basic_salary: payload.basic_pay,
        deductions: payload.deductions,
        advance_deducted: payload.advances,
        net_salary: payload.net_pay,
        status: 'draft',
        notes: [payload.notes, `Working days ${payload.working_days}, present ${payload.present_days}`].filter(Boolean).join(' | '),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['hr-payroll'] });
      setSuccess(true);
      setTimeout(onClose, 1300);
    },
    onError: (e: Error) => setErr(e.message),
  });

  const handleSubmit = (ev: React.FormEvent) => {
    ev.preventDefault();
    setErr(null);
    if (!form.emp_id) return setErr('Please select an employee');
    if (!form.month) return setErr('Month is required');
    if (!form.basic_pay) return setErr('Basic pay is required');
    mutation.mutate({
      emp_id: form.emp_id,
      month: form.month,
      working_days: Number(form.working_days) || 26,
      present_days: Number(form.present_days) || 0,
      basic_pay: Number(form.basic_pay),
      deductions: Number(form.deductions) || 0,
      advances: Number(form.advances) || 0,
      net_pay: Number(form.net_pay),
      notes: form.notes || undefined,
    });
  };

  const set =
    (key: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm((p) => ({ ...p, [key]: e.target.value }));

  const inputCls =
    'w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#142B45]/30 dark:focus:ring-blue-500/30';
  const labelCls = 'block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1';

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white dark:bg-gray-900 rounded-2xl shadow-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2">
            <IndianRupee className="w-5 h-5 text-[#142B45] dark:text-blue-300" />
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">Create Payroll Entry</h2>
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
              <p className="text-sm text-green-700 dark:text-green-400">Payroll entry created successfully!</p>
            </div>
          )}
          {err && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              <p className="text-sm text-red-600 dark:text-red-400">{err}</p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Employee */}
            <div className="sm:col-span-2">
              <label className={labelCls}>
                Employee <span className="text-red-500">*</span>
              </label>
              <select value={form.emp_id} onChange={set('emp_id')} className={inputCls}>
                <option value="">Select employee…</option>
                {employees.map((emp: any) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.full_name} ({emp.emp_id})
                  </option>
                ))}
              </select>
            </div>

            {/* Month */}
            <div>
              <label className={labelCls}>
                Month <span className="text-red-500">*</span>
              </label>
              <input type="month" value={form.month} onChange={set('month')} className={inputCls} />
            </div>

            {/* Working Days */}
            <div>
              <label className={labelCls}>Working Days</label>
              <input type="number" min="1" max="31" value={form.working_days} onChange={set('working_days')} className={inputCls} />
            </div>

            {/* Present Days */}
            <div>
              <label className={labelCls}>Present Days</label>
              <input
                type="number"
                min="0"
                max="31"
                value={form.present_days}
                onChange={set('present_days')}
                placeholder="0"
                className={inputCls}
              />
            </div>

            {/* Basic Pay */}
            <div>
              <label className={labelCls}>
                Basic Pay (₹) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.basic_pay}
                onChange={set('basic_pay')}
                placeholder="0.00"
                className={inputCls}
              />
            </div>

            {/* Deductions */}
            <div>
              <label className={labelCls}>Deductions (₹)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.deductions}
                onChange={set('deductions')}
                placeholder="0.00"
                className={inputCls}
              />
            </div>

            {/* Advances */}
            <div>
              <label className={labelCls}>Advances (₹)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.advances}
                onChange={set('advances')}
                placeholder="0.00"
                className={inputCls}
              />
            </div>
          </div>

          {/* Net Pay — read-only computed display */}
          <div className="bg-[#142B45]/5 dark:bg-blue-900/10 rounded-xl p-4 border border-[#142B45]/10 dark:border-blue-800/40">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400">Net Pay</p>
                <p className="text-xs text-gray-400 mt-0.5">Basic − Deductions − Advances</p>
              </div>
              <p className="text-2xl font-bold text-[#142B45] dark:text-blue-300">
                ₹{Number(form.net_pay).toLocaleString('en-IN')}
              </p>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className={labelCls}>Notes (optional)</label>
            <textarea
              value={form.notes}
              onChange={set('notes')}
              rows={2}
              placeholder="e.g. bonus included, late deduction…"
              className={cn(inputCls, 'resize-none')}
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
            Create Payroll
          </button>
        </div>
      </div>
    </div>
  );
}
