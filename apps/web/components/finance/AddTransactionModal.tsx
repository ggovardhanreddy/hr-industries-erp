'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X, TrendingUp, TrendingDown, Loader2 } from 'lucide-react';
import { api } from '@/lib/api/client';

interface AddTransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultType?: 'income' | 'expense';
}

const industryOptions = [
  { value: '', label: 'Select industry…' },
  { value: 'dairy', label: 'Dairy' },
  { value: 'poultry', label: 'Poultry' },
  { value: 'paper', label: 'Paper' },
  { value: 'shared', label: 'Shared' },
];

const incomeCategories = [
  'Sales Revenue',
  'Service Income',
  'Interest Income',
  'Other Income',
];

const expenseCategories = [
  'Raw Materials',
  'Labour',
  'Utilities',
  'Rent',
  'Transport',
  'Maintenance',
  'Administration',
  'Other Expense',
];

const inputCls =
  'w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#142B45]';
const labelCls = 'block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1';

export function AddTransactionModal({
  isOpen,
  onClose,
  defaultType = 'income',
}: AddTransactionModalProps) {
  const queryClient = useQueryClient();

  const [form, setForm] = useState({
    type: defaultType as 'income' | 'expense',
    amount: '',
    description: '',
    category: '',
    date: new Date().toISOString().split('T')[0],
    industry: '',
    reference: '',
  });

  const mutation = useMutation({
    mutationFn: (body: any) => api.post<any>('/api/v1/finance/transactions', body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['finance-transactions'] });
      onClose();
      setForm({
        type: defaultType,
        amount: '',
        description: '',
        category: '',
        date: new Date().toISOString().split('T')[0],
        industry: '',
        reference: '',
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(form.amount);
    if (!amount || amount <= 0) return;
    mutation.mutate({
      type: form.type,
      amount,
      description: form.description,
      ...(form.category ? { category: form.category } : {}),
      date: form.date,
      ...(form.industry ? { industry: form.industry } : {}),
      ...(form.reference ? { reference: form.reference } : {}),
    });
  };

  if (!isOpen) return null;

  const isIncome = form.type === 'income';
  const accentColor = isIncome ? '#176B4A' : '#B91C1C';
  const categories = isIncome ? incomeCategories : expenseCategories;

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2">
            {isIncome ? (
              <TrendingUp className="w-5 h-5 text-[#176B4A] dark:text-green-300" />
            ) : (
              <TrendingDown className="w-5 h-5 text-red-600 dark:text-red-400" />
            )}
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
              Add {isIncome ? 'Income' : 'Expense'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Type Toggle */}
          <div>
            <label className={labelCls}>Type</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setForm(f => ({ ...f, type: 'income', category: '' }))}
                className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium border transition-colors ${
                  form.type === 'income'
                    ? 'bg-green-50 border-green-200 text-green-700 dark:bg-green-900/20 dark:border-green-800 dark:text-green-400'
                    : 'border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800'
                }`}
              >
                <TrendingUp className="w-4 h-4" />
                Income
              </button>
              <button
                type="button"
                onClick={() => setForm(f => ({ ...f, type: 'expense', category: '' }))}
                className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium border transition-colors ${
                  form.type === 'expense'
                    ? 'bg-red-50 border-red-200 text-red-700 dark:bg-red-900/20 dark:border-red-800 dark:text-red-400'
                    : 'border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800'
                }`}
              >
                <TrendingDown className="w-4 h-4" />
                Expense
              </button>
            </div>
          </div>

          {/* Amount */}
          <div>
            <label className={labelCls}>
              Amount (₹) <span className="text-red-500">*</span>
            </label>
            <input
              required
              type="number"
              min="0.01"
              step="0.01"
              value={form.amount}
              onChange={e => setForm(f => ({ ...f, amount: e.target.value }))}
              placeholder="0.00"
              className={inputCls}
            />
          </div>

          {/* Description */}
          <div>
            <label className={labelCls}>
              Description <span className="text-red-500">*</span>
            </label>
            <input
              required
              type="text"
              value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              placeholder="Transaction description…"
              className={inputCls}
            />
          </div>

          {/* Category */}
          <div>
            <label className={labelCls}>Category</label>
            <select
              value={form.category}
              onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
              className={inputCls}
            >
              <option value="">Select category…</option>
              {categories.map(c => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Date + Industry */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Date</label>
              <input
                type="date"
                value={form.date}
                onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Industry</label>
              <select
                value={form.industry}
                onChange={e => setForm(f => ({ ...f, industry: e.target.value }))}
                className={inputCls}
              >
                {industryOptions.map(o => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Reference */}
          <div>
            <label className={labelCls}>Reference</label>
            <input
              type="text"
              value={form.reference}
              onChange={e => setForm(f => ({ ...f, reference: e.target.value }))}
              placeholder="Receipt / invoice ref…"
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
              style={{ backgroundColor: accentColor }}
              className="flex-1 py-2.5 text-white rounded-lg text-sm font-medium transition-colors opacity-100 hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {mutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
              {mutation.isPending ? 'Saving…' : `Add ${isIncome ? 'Income' : 'Expense'}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
