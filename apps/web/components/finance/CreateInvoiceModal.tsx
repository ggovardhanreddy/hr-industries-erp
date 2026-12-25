'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { X, FileText, Plus, Loader2 } from 'lucide-react';
import { api } from '@/lib/api/client';

interface CreateInvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const industryOptions = [
  { value: 'dairy', label: 'Dairy' },
  { value: 'poultry', label: 'Poultry' },
  { value: 'paper', label: 'Paper' },
  { value: 'shared', label: 'Shared' },
];

const formatINR = (amount: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(amount);

const inputCls =
  'w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#142B45]';
const labelCls = 'block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1';

export function CreateInvoiceModal({ isOpen, onClose }: CreateInvoiceModalProps) {
  const queryClient = useQueryClient();
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');

  const [form, setForm] = useState({
    customer_id: '',
    industry: 'dairy',
    invoice_date: new Date().toISOString().split('T')[0],
    due_date: '',
    description: '',
    subtotal: '',
    tax_amount: '',
  });

  const { data: customersData } = useQuery({
    queryKey: ['customers'],
    queryFn: () => api.get<any>('/api/v1/finance/customers'),
    enabled: isOpen,
  });

  const customers: any[] = Array.isArray(customersData)
    ? customersData
    : (customersData as any)?.data || [];

  const subtotal = parseFloat(form.subtotal) || 0;
  const taxAmount = parseFloat(form.tax_amount) || 0;
  const total = subtotal + taxAmount;

  const createInvoiceMutation = useMutation({
    mutationFn: (body: any) => api.post<any>('/api/v1/finance/invoices', body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['finance-invoices'] });
      onClose();
      setForm({
        customer_id: '',
        industry: 'dairy',
        invoice_date: new Date().toISOString().split('T')[0],
        due_date: '',
        description: '',
        subtotal: '',
        tax_amount: '',
      });
    },
  });

  const createCustomerMutation = useMutation({
    mutationFn: (body: any) => api.post<any>('/api/v1/finance/customers', body),
    onSuccess: (res: any) => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      const id = res?.data?.id ?? res?.id ?? '';
      setForm(f => ({ ...f, customer_id: id }));
      setShowAddCustomer(false);
      setNewCustomerName('');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createInvoiceMutation.mutate({
      customer_id: form.customer_id,
      industry: form.industry,
      invoice_date: form.invoice_date,
      ...(form.due_date ? { due_date: form.due_date } : {}),
      ...(form.description ? { description: form.description } : {}),
      subtotal,
      tax_amount: taxAmount,
      total_amount: total,
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#176B4A] dark:text-green-300" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Create Invoice</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Customer */}
          <div>
            <label className={labelCls}>
              Customer <span className="text-red-500">*</span>
            </label>
            <div className="flex gap-2">
              <select
                required
                value={form.customer_id}
                onChange={e => setForm(f => ({ ...f, customer_id: e.target.value }))}
                className={inputCls + ' flex-1'}
              >
                <option value="">Select customer…</option>
                {customers.map((c: any) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setShowAddCustomer(v => !v)}
                className="shrink-0 flex items-center gap-1 px-3 py-2 border border-dashed border-[#176B4A] text-[#176B4A] dark:border-green-400 dark:text-green-400 rounded-lg text-xs font-medium hover:bg-[#176B4A]/5 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
            {showAddCustomer && (
              <div className="mt-2 flex gap-2">
                <input
                  value={newCustomerName}
                  onChange={e => setNewCustomerName(e.target.value)}
                  placeholder="New customer name"
                  className={inputCls + ' flex-1'}
                />
                <button
                  type="button"
                  disabled={!newCustomerName.trim() || createCustomerMutation.isPending}
                  onClick={() =>
                    createCustomerMutation.mutate({ name: newCustomerName.trim() })
                  }
                  className="px-3 py-2 bg-[#176B4A] text-white rounded-lg text-xs font-medium disabled:opacity-50 hover:bg-[#1a7a56] transition-colors"
                >
                  {createCustomerMutation.isPending ? '…' : 'Save'}
                </button>
              </div>
            )}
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

          {/* Dates */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>
                Invoice Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                required
                value={form.invoice_date}
                onChange={e => setForm(f => ({ ...f, invoice_date: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Due Date</label>
              <input
                type="date"
                value={form.due_date}
                onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))}
                className={inputCls}
              />
            </div>
          </div>

          {/* Description */}
          <div>
            <label className={labelCls}>Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              placeholder="Invoice description…"
              className={inputCls + ' resize-none'}
            />
          </div>

          {/* Amounts */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>
                Subtotal (₹) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                value={form.subtotal}
                onChange={e => setForm(f => ({ ...f, subtotal: e.target.value }))}
                placeholder="0.00"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Tax Amount (₹)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.tax_amount}
                onChange={e => setForm(f => ({ ...f, tax_amount: e.target.value }))}
                placeholder="0.00"
                className={inputCls}
              />
            </div>
          </div>

          {/* Total */}
          <div className="bg-gray-50 dark:bg-gray-800 rounded-lg px-4 py-3 flex items-center justify-between">
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Total Amount
            </span>
            <span className="text-lg font-bold font-mono text-[#176B4A] dark:text-green-300">
              {formatINR(total)}
            </span>
          </div>

          {/* Error */}
          {createInvoiceMutation.isError && (
            <p className="text-xs text-red-600 dark:text-red-400">
              {(createInvoiceMutation.error as Error).message}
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
              disabled={createInvoiceMutation.isPending}
              className="flex-1 py-2.5 bg-[#176B4A] hover:bg-[#1a7a56] text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {createInvoiceMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
              {createInvoiceMutation.isPending ? 'Creating…' : 'Create Invoice'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
