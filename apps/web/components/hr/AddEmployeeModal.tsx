'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import {
  X, UserPlus, AlertCircle, Loader2, ChevronDown, ChevronUp, IndianRupee,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface AddEmployeeModalProps {
  onClose: () => void;
  onSaved?: () => void;
}

export function AddEmployeeModal({ onClose, onSaved }: AddEmployeeModalProps) {
  const qc = useQueryClient();

  const [form, setForm] = useState({
    emp_id: '',
    full_name: '',
    designation: '',
    department: '',
    mobile: '',
    email: '',
    joining_date: '',
    employment_type: '',
    salary: '',
    aadhar: '',
    pan: '',
    bank_account: '',
    bank_ifsc: '',
    address: '',
    emergency_contact: '',
    notes: '',
  });

  const [showAdvance, setShowAdvance] = useState(false);
  const [advance, setAdvance] = useState({
    amount: '',
    advance_date: new Date().toISOString().slice(0, 10),
    reason: '',
    repayment_months: '',
  });

  const [err, setErr] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      // Map the form's field names onto the API's employee schema (/api/v1/employees).
      const p = payload as Record<string, any>;
      const employment = ['permanent', 'contract', 'daily_wage', 'casual'].includes(String(p.employment_type))
        ? p.employment_type : undefined;
      const body: Record<string, unknown> = {
        employee_code: p.emp_id,
        full_name: p.full_name,
        designation: p.designation,
        department: p.department,
        phone: p.mobile,
        email: p.email,
        joining_date: p.joining_date || new Date().toISOString().slice(0, 10),
        employment_type: employment,
        base_salary: p.salary,
        bank_account: p.bank_account,
        ifsc_code: p.bank_ifsc,
        address: p.address,
        notes: [p.notes, p.emergency_contact ? `Emergency contact: ${p.emergency_contact}` : '',
                p.aadhar ? `Aadhaar: ${p.aadhar}` : '', p.pan ? `PAN: ${p.pan}` : ''].filter(Boolean).join('\n') || undefined,
      };
      const emp = await api.post<any>('/api/v1/employees', body);
      if (showAdvance && advance.amount) {
        const empId = (emp as any)?.data?.id ?? (emp as any)?.id;
        if (empId) {
          await api.post(`/api/v1/employees/${empId}/advances`, {
            amount: Number(advance.amount),
            advance_date: advance.advance_date,
            reason: advance.reason || undefined,
            notes: advance.repayment_months ? `Repay over ${advance.repayment_months} months` : undefined,
          });
        }
      }
      return emp;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['hr-employees'] });
      qc.invalidateQueries({ queryKey: ['hr-employees-list'] });
      onSaved?.();
      onClose();
    },
    onError: (e: Error) => setErr(e.message),
  });

  const handleSubmit = (ev: React.FormEvent) => {
    ev.preventDefault();
    setErr(null);
    if (!form.emp_id.trim()) return setErr('Employee ID is required');
    if (!form.full_name.trim()) return setErr('Full name is required');
    mutation.mutate({
      emp_id: form.emp_id,
      full_name: form.full_name,
      designation: form.designation || undefined,
      department: form.department || undefined,
      mobile: form.mobile || undefined,
      email: form.email || undefined,
      joining_date: form.joining_date || undefined,
      employment_type: form.employment_type || undefined,
      salary: form.salary ? Number(form.salary) : undefined,
      aadhar: form.aadhar || undefined,
      pan: form.pan || undefined,
      bank_account: form.bank_account || undefined,
      bank_ifsc: form.bank_ifsc || undefined,
      address: form.address || undefined,
      emergency_contact: form.emergency_contact || undefined,
      notes: form.notes || undefined,
    });
  };

  const set =
    (key: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm((p) => ({ ...p, [key]: e.target.value }));

  const setAdv =
    (key: keyof typeof advance) =>
    (e: React.ChangeEvent<HTMLInputElement>) =>
      setAdvance((p) => ({ ...p, [key]: e.target.value }));

  const inputCls =
    'w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#142B45]/30 dark:focus:ring-blue-500/30';
  const labelCls = 'block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1';
  const sectionTitleCls =
    'text-xs font-semibold text-[#142B45] dark:text-blue-300 uppercase tracking-wide mb-3';

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-white dark:bg-gray-900 rounded-2xl shadow-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-[#142B45] dark:text-blue-300" />
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">Add Employee</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          >
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {err && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              <p className="text-sm text-red-600 dark:text-red-400">{err}</p>
            </div>
          )}

          {/* Basic Info */}
          <div>
            <p className={sectionTitleCls}>Basic Information</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>
                  Employee ID <span className="text-red-500">*</span>
                </label>
                <input value={form.emp_id} onChange={set('emp_id')} placeholder="EMP001" className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  value={form.full_name}
                  onChange={set('full_name')}
                  placeholder="Full legal name"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Designation</label>
                <input
                  value={form.designation}
                  onChange={set('designation')}
                  placeholder="e.g. Farm Manager"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Department</label>
                <select value={form.department} onChange={set('department')} className={inputCls}>
                  <option value="">Select department</option>
                  <option value="dairy">Dairy</option>
                  <option value="poultry">Poultry</option>
                  <option value="paper">Paper</option>
                  <option value="admin">Admin</option>
                  <option value="accounts">Accounts</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Mobile</label>
                <input
                  type="tel"
                  value={form.mobile}
                  onChange={set('mobile')}
                  placeholder="+91 9876543210"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Email</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={set('email')}
                  placeholder="employee@example.com"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Joining Date</label>
                <input type="date" value={form.joining_date} onChange={set('joining_date')} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Employment Type</label>
                <select value={form.employment_type} onChange={set('employment_type')} className={inputCls}>
                  <option value="">Select type</option>
                  <option value="full_time">Full Time</option>
                  <option value="part_time">Part Time</option>
                  <option value="contract">Contract</option>
                  <option value="daily_wage">Daily Wage</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Salary (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.salary}
                  onChange={set('salary')}
                  placeholder="0.00"
                  className={inputCls}
                />
              </div>
            </div>
          </div>

          {/* Identity & Banking */}
          <div>
            <p className={sectionTitleCls}>Identity &amp; Banking</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Aadhar Number</label>
                <input
                  value={form.aadhar}
                  onChange={set('aadhar')}
                  placeholder="XXXX XXXX XXXX"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>PAN Number</label>
                <input
                  value={form.pan}
                  onChange={set('pan')}
                  placeholder="ABCDE1234F"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Bank Account Number</label>
                <input
                  value={form.bank_account}
                  onChange={set('bank_account')}
                  placeholder="Account number"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Bank IFSC Code</label>
                <input
                  value={form.bank_ifsc}
                  onChange={set('bank_ifsc')}
                  placeholder="SBIN0001234"
                  className={inputCls}
                />
              </div>
            </div>
          </div>

          {/* Contact & Notes */}
          <div>
            <p className={sectionTitleCls}>Contact &amp; Notes</p>
            <div className="grid grid-cols-1 gap-4">
              <div>
                <label className={labelCls}>Address</label>
                <input
                  value={form.address}
                  onChange={set('address')}
                  placeholder="Residential address"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Emergency Contact</label>
                <input
                  value={form.emergency_contact}
                  onChange={set('emergency_contact')}
                  placeholder="Name & phone number"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Notes</label>
                <textarea
                  value={form.notes}
                  onChange={set('notes')}
                  rows={2}
                  className={cn(inputCls, 'resize-none')}
                />
              </div>
            </div>
          </div>

          {/* Quick Add Advance */}
          <div className="border border-dashed border-[#142B45]/20 dark:border-blue-700/30 rounded-xl p-4">
            <button
              type="button"
              onClick={() => setShowAdvance((p) => !p)}
              className="flex items-center gap-2 w-full text-sm font-medium text-[#142B45] dark:text-blue-300"
            >
              <IndianRupee className="w-4 h-4" />
              Quick Add Advance (Optional)
              <span className="ml-auto">
                {showAdvance ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </span>
            </button>
            {showAdvance && (
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Amount (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={advance.amount}
                    onChange={setAdv('amount')}
                    placeholder="0"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Advance Date</label>
                  <input type="date" value={advance.advance_date} onChange={setAdv('advance_date')} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Reason</label>
                  <input
                    value={advance.reason}
                    onChange={setAdv('reason')}
                    placeholder="Reason for advance"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Repayment Months</label>
                  <input
                    type="number"
                    min="1"
                    value={advance.repayment_months}
                    onChange={setAdv('repayment_months')}
                    placeholder="e.g. 3"
                    className={inputCls}
                  />
                </div>
              </div>
            )}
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
            disabled={mutation.isPending}
            className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold bg-[#142B45] text-white hover:bg-[#1a3659] disabled:opacity-60 transition-colors"
          >
            {mutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
            Add Employee
          </button>
        </div>
      </div>
    </div>
  );
}
