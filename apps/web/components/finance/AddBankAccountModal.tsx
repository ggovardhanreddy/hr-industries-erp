'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X, Landmark, Loader2 } from 'lucide-react';
import { api } from '@/lib/api/client';

interface AddBankAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const accountTypes = [
  { value: 'current', label: 'Current Account' },
  { value: 'savings', label: 'Savings Account' },
  { value: 'cash', label: 'Cash' },
];

const inputCls =
  'w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#142B45]';
const labelCls = 'block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1';

export function AddBankAccountModal({ isOpen, onClose }: AddBankAccountModalProps) {
  const queryClient = useQueryClient();

  const [form, setForm] = useState({
    name: '',
    account_number: '',
    bank_name: '',
    branch: '',
    ifsc_code: '',
    account_type: 'current',
    opening_balance: '',
  });

  const mutation = useMutation({
    mutationFn: (body: any) => api.post<any>('/api/v1/finance/bank-accounts', body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bank-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['finance-accounts'] });
      onClose();
      setForm({
        name: '',
        account_number: '',
        bank_name: '',
        branch: '',
        ifsc_code: '',
        account_type: 'current',
        opening_balance: '',
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate({
      name: form.name.trim(),
      ...(form.account_number ? { account_number: form.account_number } : {}),
      ...(form.bank_name ? { bank_name: form.bank_name } : {}),
      ...(form.branch ? { branch: form.branch } : {}),
      ...(form.ifsc_code ? { ifsc_code: form.ifsc_code } : {}),
      account_type: form.account_type,
      ...(form.opening_balance ? { opening_balance: parseFloat(form.opening_balance) } : {}),
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2">
            <Landmark className="w-5 h-5 text-[#142B45] dark:text-blue-300" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Add Bank Account</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Account Name */}
          <div>
            <label className={labelCls}>
              Account Name <span className="text-red-500">*</span>
            </label>
            <input
              required
              type="text"
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Dairy Operations Account"
              className={inputCls}
            />
          </div>

          {/* Bank Name + Account Number */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Bank Name</label>
              <input
                type="text"
                value={form.bank_name}
                onChange={e => setForm(f => ({ ...f, bank_name: e.target.value }))}
                placeholder="SBI / HDFC / ICICI…"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Account Number</label>
              <input
                type="text"
                value={form.account_number}
                onChange={e => setForm(f => ({ ...f, account_number: e.target.value }))}
                placeholder="XXXXXXXXXXXXXXXX"
                className={inputCls}
              />
            </div>
          </div>

          {/* Branch + IFSC */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Branch</label>
              <input
                type="text"
                value={form.branch}
                onChange={e => setForm(f => ({ ...f, branch: e.target.value }))}
                placeholder="Branch name"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>IFSC Code</label>
              <input
                type="text"
                value={form.ifsc_code}
                onChange={e => setForm(f => ({ ...f, ifsc_code: e.target.value.toUpperCase() }))}
                placeholder="SBIN0XXXXXXX"
                className={inputCls + ' uppercase'}
              />
            </div>
          </div>

          {/* Account Type */}
          <div>
            <label className={labelCls}>Account Type</label>
            <select
              value={form.account_type}
              onChange={e => setForm(f => ({ ...f, account_type: e.target.value }))}
              className={inputCls}
            >
              {accountTypes.map(t => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          {/* Opening Balance */}
          <div>
            <label className={labelCls}>Opening Balance (₹)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.opening_balance}
              onChange={e => setForm(f => ({ ...f, opening_balance: e.target.value }))}
              placeholder="0.00"
              className={inputCls}
            />
          </div>

          {mutation.isError && (
            <p className="text-xs text-red-600 dark:text-red-400">
              {(mutation.error as Error).message}
            </p>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 border border-gray-200 dark:border-gray-700 rounded-lg text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="flex-1 py-2.5 bg-[#142B45] hover:bg-[#1a3659] text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {mutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
              {mutation.isPending ? 'Saving…' : 'Add Account'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
