'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { cn } from '@/lib/utils';
import {
  Users,
  UserPlus,
  UserCog,
  IndianRupee,
  Building2,
  Pencil,
  CalendarDays,
  X,
  Loader2,
  AlertCircle,
  FileText,
} from 'lucide-react';
import { MarkAttendanceModal } from '@/components/hr/MarkAttendanceModal';
import { CreatePayrollModal } from '@/components/hr/CreatePayrollModal';

// ── Types ─────────────────────────────────────────────────────────────────────

interface Employee {
  id: string;
  employee_code: string;
  full_name: string;
  phone?: string;
  email?: string;
  joining_date: string;
  department?: string;
  designation?: string;
  industry?: 'dairy' | 'poultry' | 'paper' | 'shared';
  employment_type?: 'permanent' | 'contract' | 'daily_wage' | 'casual';
  salary_type?: 'monthly' | 'daily' | 'weekly';
  base_salary?: number;
  status?: 'active' | 'inactive' | 'terminated';
  notes?: string;
}

interface EmployeeSummary {
  total_employees: number;
  active_employees: number;
  by_industry: { dairy: number; poultry: number; paper: number; shared: number };
}

// ── Badge helpers ─────────────────────────────────────────────────────────────

const industryBadge: Record<string, string> = {
  dairy:   'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  poultry: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
  paper:   'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300',
  shared:  'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
};

const industryLabel: Record<string, string> = {
  dairy: 'Dairy', poultry: 'Poultry', paper: 'Paper', shared: 'Shared',
};

const empTypeBadge: Record<string, string> = {
  permanent:  'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  contract:   'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
  daily_wage: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300',
  casual:     'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
};

const empTypeLabel: Record<string, string> = {
  permanent: 'Permanent', contract: 'Contract', daily_wage: 'Daily Wage', casual: 'Casual',
};

const statusBadge: Record<string, string> = {
  active:     'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
  inactive:   'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
  terminated: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
};

// ── Add / Edit Employee Modal ─────────────────────────────────────────────────

interface EmployeeFormProps {
  initial?: Partial<Employee>;
  onClose: () => void;
  onSaved: () => void;
}

function EmployeeFormModal({ initial, onClose, onSaved }: EmployeeFormProps) {
  const qc = useQueryClient();
  const isEdit = Boolean(initial?.id);

  const [form, setForm] = useState({
    employee_code: initial?.employee_code ?? '',
    full_name: initial?.full_name ?? '',
    phone: initial?.phone ?? '',
    email: initial?.email ?? '',
    joining_date: initial?.joining_date?.slice(0, 10) ?? '',
    department: initial?.department ?? '',
    designation: initial?.designation ?? '',
    industry: initial?.industry ?? 'shared',
    employment_type: initial?.employment_type ?? 'permanent',
    salary_type: initial?.salary_type ?? 'monthly',
    base_salary: initial?.base_salary?.toString() ?? '',
    notes: initial?.notes ?? '',
  });

  const [err, setErr] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      isEdit
        ? api.patch(`/api/v1/employees/${initial!.id}`, payload)
        : api.post('/api/v1/employees', payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employees'] });
      qc.invalidateQueries({ queryKey: ['employees-summary'] });
      onSaved();
      onClose();
    },
    onError: (e: Error) => setErr(e.message),
  });

  const handleSubmit = (ev: React.FormEvent) => {
    ev.preventDefault();
    setErr(null);
    if (!form.employee_code.trim()) return setErr('Employee code is required');
    if (!form.full_name.trim()) return setErr('Full name is required');
    if (!form.joining_date) return setErr('Joining date is required');
    mutation.mutate({
      ...form,
      base_salary: form.base_salary ? Number(form.base_salary) : undefined,
    });
  };

  const field = (
    label: string,
    key: keyof typeof form,
    opts?: { type?: string; required?: boolean; placeholder?: string },
  ) => (
    <div>
      <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
        {label}{opts?.required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      <input
        type={opts?.type ?? 'text'}
        value={form[key]}
        onChange={(e) => setForm((p) => ({ ...p, [key]: e.target.value }))}
        placeholder={opts?.placeholder}
        className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#142B45]/30 dark:focus:ring-blue-500/30"
      />
    </div>
  );

  const select = (
    label: string,
    key: keyof typeof form,
    options: { value: string; label: string }[],
  ) => (
    <div>
      <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">{label}</label>
      <select
        value={form[key]}
        onChange={(e) => setForm((p) => ({ ...p, [key]: e.target.value }))}
        className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#142B45]/30"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-2xl bg-white dark:bg-gray-900 rounded-2xl shadow-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2">
            <UserCog className="w-5 h-5 text-[#142B45] dark:text-blue-300" />
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">
              {isEdit ? 'Edit Employee' : 'Add New Employee'}
            </h2>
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
          {err && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              <p className="text-sm text-red-600 dark:text-red-400">{err}</p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {field('Employee Code', 'employee_code', { required: true, placeholder: 'EMP001' })}
            {field('Full Name', 'full_name', { required: true, placeholder: 'Full legal name' })}
            {field('Phone', 'phone', { type: 'tel', placeholder: '+91 9876543210' })}
            {field('Email', 'email', { type: 'email', placeholder: 'employee@example.com' })}
            {field('Joining Date', 'joining_date', { type: 'date', required: true })}
            {field('Department', 'department', { placeholder: 'e.g. Operations' })}
            {field('Designation', 'designation', { placeholder: 'e.g. Farm Manager' })}
            {field('Base Salary (₹)', 'base_salary', { type: 'number', placeholder: '0.00' })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {select('Industry', 'industry', [
              { value: 'dairy',   label: '🐄 Dairy' },
              { value: 'poultry', label: '🐓 Poultry' },
              { value: 'paper',   label: '📄 Paper' },
              { value: 'shared',  label: '🏢 Shared' },
            ])}
            {select('Employment Type', 'employment_type', [
              { value: 'permanent',  label: 'Permanent' },
              { value: 'contract',   label: 'Contract' },
              { value: 'daily_wage', label: 'Daily Wage' },
              { value: 'casual',     label: 'Casual' },
            ])}
            {select('Salary Type', 'salary_type', [
              { value: 'monthly', label: 'Monthly' },
              { value: 'daily',   label: 'Daily' },
              { value: 'weekly',  label: 'Weekly' },
            ])}
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Notes</label>
            <textarea
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              rows={2}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#142B45]/30 resize-none"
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
            disabled={mutation.isPending}
            className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold bg-[#142B45] text-white hover:bg-[#1a3659] disabled:opacity-60 transition-colors"
          >
            {mutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
            {isEdit ? 'Save Changes' : 'Add Employee'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Summary Card ──────────────────────────────────────────────────────────────

function SummaryCard({
  label, value, sub, color,
}: { label: string; value: number; sub?: string; color?: string }) {
  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-4">
      <p className="text-xs font-medium text-gray-500 dark:text-gray-400">{label}</p>
      <p className={cn('text-2xl font-bold mt-1', color ?? 'text-gray-900 dark:text-white')}>{value}</p>
      {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
    </div>
  );
}

// ── Loading skeleton ──────────────────────────────────────────────────────────

function TableSkeleton() {
  return (
    <div className="p-4 space-y-3">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="h-10 rounded-lg bg-gray-100 dark:bg-gray-800 animate-pulse" />
      ))}
    </div>
  );
}

// ── Main View ─────────────────────────────────────────────────────────────────

export function EmployeesView() {
  const [industryFilter, setIndustryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('active');
  const [showAdd, setShowAdd] = useState(false);
  const [editEmployee, setEditEmployee] = useState<Employee | null>(null);
  const [attendanceEmpId, setAttendanceEmpId] = useState<string | null>(null);
  const [showPayroll, setShowPayroll] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ['employees', industryFilter, statusFilter],
    queryFn: () => {
      const params = new URLSearchParams();
      if (industryFilter) params.set('industry', industryFilter);
      if (statusFilter) params.set('status', statusFilter);
      const qs = params.toString();
      return api.get<any>(`/api/v1/employees${qs ? `?${qs}` : ''}`);
    },
  });

  const { data: summaryData } = useQuery({
    queryKey: ['employees-summary'],
    queryFn: () => api.get<any>('/api/v1/employees/summary'),
  });

  const employees: Employee[] = Array.isArray(data) ? data : (data as any)?.data || [];
  const summary: EmployeeSummary | null = (summaryData as any)?.data ?? null;

  const industryFilters = [
    { value: '', label: 'All Industries' },
    { value: 'dairy',   label: '🐄 Dairy' },
    { value: 'poultry', label: '🐓 Poultry' },
    { value: 'paper',   label: '📄 Paper' },
    { value: 'shared',  label: '🏢 Shared' },
  ];

  const statusFilters = [
    { value: '', label: 'All' },
    { value: 'active', label: 'Active' },
    { value: 'inactive', label: 'Inactive' },
    { value: 'terminated', label: 'Terminated' },
  ];

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Users className="w-6 h-6 text-[#142B45] dark:text-blue-300" />
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Employees & Workforce</h1>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Manage employees across all HR Industries divisions
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowPayroll(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-[#142B45] text-[#142B45] dark:border-blue-400 dark:text-blue-300 text-sm font-semibold hover:bg-[#142B45]/5 transition-colors"
          >
            <FileText className="w-4 h-4" />
            Payroll
          </button>
          <button
            onClick={() => setShowAdd(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#142B45] text-white text-sm font-semibold hover:bg-[#1a3659] transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            Add Employee
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <SummaryCard label="Total Employees" value={summary.total_employees} />
          <SummaryCard label="Active" value={summary.active_employees} color="text-green-600 dark:text-green-400" />
          <SummaryCard label="Dairy" value={summary.by_industry.dairy} color="text-amber-600 dark:text-amber-400" />
          <SummaryCard label="Poultry" value={summary.by_industry.poultry} color="text-purple-600 dark:text-purple-400" />
          <SummaryCard label="Paper" value={summary.by_industry.paper} color="text-emerald-600 dark:text-emerald-400" />
          <SummaryCard label="Shared" value={summary.by_industry.shared} color="text-blue-600 dark:text-blue-400" />
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex gap-1 p-1 bg-gray-100 dark:bg-gray-800 rounded-lg">
          {industryFilters.map((f) => (
            <button
              key={f.value}
              onClick={() => setIndustryFilter(f.value)}
              className={cn(
                'px-3 py-1.5 rounded-md text-xs font-medium transition-colors',
                industryFilter === f.value
                  ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200',
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex gap-1 p-1 bg-gray-100 dark:bg-gray-800 rounded-lg">
          {statusFilters.map((f) => (
            <button
              key={f.value}
              onClick={() => setStatusFilter(f.value)}
              className={cn(
                'px-3 py-1.5 rounded-md text-xs font-medium transition-colors',
                statusFilter === f.value
                  ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200',
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
        {isLoading ? (
          <TableSkeleton />
        ) : error ? (
          <div className="p-10 text-center">
            <AlertCircle className="w-10 h-10 text-red-300 mx-auto mb-3" />
            <p className="text-sm text-red-500">Failed to load employees.</p>
          </div>
        ) : employees.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-100 dark:border-gray-700">
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Code</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Name</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Role / Dept</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Industry</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Type</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Base Salary</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Status</th>
                  <th className="text-xs font-medium text-gray-500 px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                {employees.map((emp) => (
                  <tr
                    key={emp.id}
                    className="hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-colors"
                  >
                    <td className="px-4 py-3 font-mono text-xs text-gray-500">
                      {emp.employee_code}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-[#142B45] flex items-center justify-center shrink-0">
                          <span className="text-xs font-bold text-white">
                            {emp.full_name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()}
                          </span>
                        </div>
                        <div>
                          <a
                            href={`/employees/${emp.id}`}
                            className="font-medium text-gray-900 dark:text-white hover:text-[#142B45] dark:hover:text-blue-300 hover:underline transition-colors"
                          >
                            {emp.full_name}
                          </a>
                          {emp.phone && (
                            <p className="text-xs text-gray-400">{emp.phone}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-gray-900 dark:text-white">{emp.designation ?? '—'}</p>
                      {emp.department && (
                        <p className="text-xs text-gray-400">{emp.department}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {emp.industry ? (
                        <span className={cn(
                          'text-xs px-2.5 py-1 rounded-full font-medium capitalize',
                          industryBadge[emp.industry] ?? 'bg-gray-100 text-gray-600',
                        )}>
                          {industryLabel[emp.industry] ?? emp.industry}
                        </span>
                      ) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      {emp.employment_type ? (
                        <span className={cn(
                          'text-xs px-2.5 py-1 rounded-full font-medium',
                          empTypeBadge[emp.employment_type] ?? 'bg-gray-100 text-gray-600',
                        )}>
                          {empTypeLabel[emp.employment_type] ?? emp.employment_type}
                        </span>
                      ) : '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-gray-900 dark:text-white">
                      {emp.base_salary != null ? (
                        <span className="flex items-center justify-end gap-0.5">
                          <IndianRupee className="w-3.5 h-3.5" />
                          {emp.base_salary.toLocaleString('en-IN')}
                        </span>
                      ) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn(
                        'text-xs px-2 py-0.5 rounded-full font-medium capitalize',
                        statusBadge[emp.status ?? 'active'] ?? 'bg-gray-100 text-gray-600',
                      )}>
                        {emp.status ?? 'active'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1 justify-end">
                        <button
                          onClick={() => setEditEmployee(emp)}
                          className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                          title="Edit employee"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setAttendanceEmpId(emp.id)}
                          className="p-1.5 rounded-lg hover:bg-green-50 dark:hover:bg-green-900/20 transition-colors text-gray-400 hover:text-[#176B4A] dark:hover:text-green-400"
                          title="Mark attendance"
                        >
                          <CalendarDays className="w-3.5 h-3.5" />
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
            <Building2 className="w-10 h-10 text-gray-200 dark:text-gray-700 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-500 dark:text-gray-400">No employees found</p>
            <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
              {industryFilter || statusFilter
                ? 'Try adjusting your filters'
                : 'Add your first employee to get started'}
            </p>
          </div>
        )}
      </div>

      {/* Modals */}
      {showAdd && (
        <EmployeeFormModal onClose={() => setShowAdd(false)} onSaved={() => {}} />
      )}
      {editEmployee && (
        <EmployeeFormModal
          initial={editEmployee}
          onClose={() => setEditEmployee(null)}
          onSaved={() => {}}
        />
      )}
      {attendanceEmpId && (
        <MarkAttendanceModal
          empId={attendanceEmpId}
          onClose={() => setAttendanceEmpId(null)}
        />
      )}
      {showPayroll && (
        <CreatePayrollModal onClose={() => setShowPayroll(false)} />
      )}
    </div>
  );
}
