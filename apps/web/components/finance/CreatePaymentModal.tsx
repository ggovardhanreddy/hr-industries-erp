'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { X, CreditCard, Loader2 } from 'lucide-react';
import { api } from '@/lib/api/client';

interface CreatePaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const industryOptions = [
  { value: 'dairy', label: 'Dairy' },
  { value: 'poultry', label: 'Poultry' },
  { value: 'paper', label: 'Paper' },
  { value: 'shared', label: 'Shared' },
];

const paymentMethods = [
  { value: 'cash', label: 'Cash' },
  { value: 'bank', label: 'Bank Transfer' },
  { value: 'upi', label: 'UPI' },
  { value: 'cheque', label: 'Cheque' },
];

const inputCls =
  'w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#142B45]';
const labelCls = 'block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1';

export function CreatePaymentModal({ isOpen, onClose }: CreatePaymentModalProps) {
  const queryClient = useQueryClient();
  // One key per payment attempt: retries/double taps return the same payment instead of a duplicate.
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());

  const [form, setForm] = useState({
    payment_type: 'outgoing' as 'outgoing' | 'incoming',
    industry: 'dairy',
    amount: '',
    payment_date: new Date().toISOString().split('T')[0],
    payment_method: 'bank',
    bank_account_id: '',
    reference: '',
    description: '',
  });

  const { data: bankData } = useQuery({
    queryKey: ['bank-accounts'],
    queryFn: () => api.get<any>('/api/v1/finance/bank-accounts'),
    enabled: isOpen,
  });

  const bankAccounts: any[] = Array.isArray(bankData)
    ? bankData
    : (bankData as any)?.data || [];

  const createPaymentMutation = useMutation({
    mutationFn: (body: any) => api.post<any>('/api/v1/finance/payments', { idempotency_key: idempotencyKey, ...body }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      setIdempotencyKey(crypto.randomUUID());
      queryClient.invalidateQueries({ queryKey: ['approvals'] });
      onClose();
      setForm({
        payment_type: 'outgoing',
        industry: 'dairy',
        amount: '',
        payment_date: new Date().toISOString().split('T')[0],
        payment_method: 'bank',
        bank_account_id: '',
        reference: '',
        description: '',
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(form.amount);
    if (!amount || amount <= 0) return;
    createPaymentMutation.mutate({
      payment_type: form.payment_type,
      industry: form.industry,
      amount,
      payment_date: form.payment_date,
      payment_method: form.payment_method,
      ...(form.bank_account_id ? { bank_account_id: form.bank_account_id } : {}),
      ...(form.reference ? { reference: form.reference } : {}),
      ...(form.description ? { description: form.description } : {}),
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-[#142B45] dark:text-blue-300" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">New Payment</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Type */}
          <div>
            <label className={labelCls}>Payment Type</label>
            <div className="grid grid-cols-2 gap-2">
              {(['outgoing', 'incoming'] as const).map(type => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setForm(f => ({ ...f, payment_type: type }))}
                  className={`py-2.5 rounded-lg text-sm font-medium border transition-colors capitalize ${
                    form.payment_type === type
                      ? type === 'outgoing'
                        ? 'bg-red-50 border-red-200 text-red-700 dark:bg-red-900/20 dark:border-red-800 dark:text-red-400'
                        : 'bg-green-50 border-green-200 text-green-700 dark:bg-green-900/20 dark:border-green-800 dark:text-green-400'
                      : 'border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800'
                  }`}
                >
                  {type === 'outgoing' ? '↑ Outgoing' : '↓ Incoming'}
                </button>
              ))}
            </div>
          </div>

          {/* Industry */}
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

          {/* Amount + Date */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>
                Amount (₹) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                required
                min="0.01"
                step="0.01"
                value={form.amount}
                onChange={e => setForm(f => ({ ...f, amount: e.target.value }))}
                placeholder="0.00"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Payment Date</label>
              <input
                type="date"
                value={form.payment_date}
                onChange={e => setForm(f => ({ ...f, payment_date: e.target.value }))}
                className={inputCls}
              />
            </div>
          </div>

          {/* Method */}
          <div>
            <label className={labelCls}>Payment Method</label>
            <select
              value={form.payment_method}
              onChange={e => setForm(f => ({ ...f, payment_method: e.target.value }))}
              className={inputCls}
            >
              {paymentMethods.map(m => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          {/* Bank Account */}
          {form.payment_method === 'bank' && (
            <div>
              <label className={labelCls}>Bank Account</label>
              <select
                value={form.bank_account_id}
                onChange={e => setForm(f => ({ ...f, bank_account_id: e.target.value }))}
                className={inputCls}
              >
                <option value="">Select bank account…</option>
                {bankAccounts.map((acc: any) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} — {acc.bank_name ?? acc.account_number}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Reference */}
          <div>
            <label className={labelCls}>Reference Number</label>
            <input
              type="text"
              value={form.reference}
              onChange={e => setForm(f => ({ ...f, reference: e.target.value }))}
              placeholder="Cheque no / UTR / Ref…"
              className={inputCls}
            />
          </div>

          {/* Description */}
          <div>
            <label className={labelCls}>Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              placeholder="Payment description…"
              className={inputCls + ' resize-none'}
            />
          </div>

          {/* Error */}
          {createPaymentMutation.isError && (
            <p className="text-xs text-red-600 dark:text-red-400">
              {(createPaymentMutation.error as Error).message}
            </p>
          )}

          {/* Actions */}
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
              disabled={createPaymentMutation.isPending}
              className="flex-1 py-2.5 bg-[#142B45] hover:bg-[#1a3659] text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {createPaymentMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
              {createPaymentMutation.isPending ? 'Submitting…' : 'Submit Payment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
