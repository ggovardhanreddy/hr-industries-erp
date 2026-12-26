'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { useAdminAuth } from '@/components/auth/AdminAuth';

interface Row { id: string; kind: 'bill' | 'invoice'; direction: 'payable' | 'receivable'; number: string; party: string; doc_date: string; due_date?: string; total_amount: number; paid_amount: number; balance: number; status: string }
interface Settlement { id: string; amount: number; paid_on: string; method?: string; reference?: string; status: 'posted' | 'reversed'; reversed_reason?: string; admin_name?: string }
const inr = (n: number) => `₹${Number(n).toLocaleString('en-IN')}`;
const unwrap = (d: any) => d?.data ?? d;

/** Money paid (bills, "whom we paid") and money received (invoices, "who paid us"), with partial payments and reversals. */
export function BillingOverview() {
  const { requireAdmin, admin, ready } = useAdminAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState<'payable' | 'receivable'>('payable');
  const [sel, setSel] = useState<Row | null>(null);
  const [amt, setAmt] = useState(''); const [method, setMethod] = useState('cash'); const [ref, setRef] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const q = useQuery({ queryKey: ['billing-overview', !!admin], enabled: !!admin, queryFn: () => api.get<any>('/api/v1/billing/overview').then(unwrap) });
  const hist = useQuery({ queryKey: ['settlements', sel?.id], enabled: !!sel && !!admin, queryFn: () => api.get<any>(`/api/v1/billing/${sel!.kind}/${sel!.id}/settlements`).then(unwrap) as Promise<Settlement[]> });
  const refresh = () => { qc.invalidateQueries({ queryKey: ['billing-overview'] }); qc.invalidateQueries({ queryKey: ['settlements'] }); qc.invalidateQueries({ queryKey: ['bills'] }); };

  if (!admin) return (
    <section className="bg-white rounded-xl border border-gray-100 p-4 flex items-center justify-between gap-3">
      <p className="text-sm text-gray-600">Payments received and paid, with balances, are visible to administrators.</p>
      <button disabled={!ready} onClick={() => requireAdmin()} className="px-3 py-2 text-sm bg-amber-600 text-white rounded-lg">Admin sign in</button>
    </section>);

  const d = q.data; const rows: Row[] = (d?.rows ?? []).filter((r: Row) => r.direction === tab);
  const t = d?.totals;
  const verb = tab === 'payable' ? 'Pay' : 'Receive';
  const act = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); setMsg(ok); setAmt(''); setRef(''); refresh(); } catch (e: any) { setMsg(e.message || 'Failed'); } };
  const inp = 'px-3 py-2 text-sm border border-gray-200 rounded-lg';

  return (
    <section className="bg-white rounded-xl border border-gray-100 p-4 space-y-3">
      <div className="flex flex-wrap gap-2">
        <button onClick={() => setTab('payable')} className={`px-3 py-2 rounded-lg text-sm border ${tab === 'payable' ? 'bg-gray-900 text-white' : ''}`}>Paid out – whom we paid {t ? `(to pay ${inr(t.still_to_pay)})` : ''}</button>
        <button onClick={() => setTab('receivable')} className={`px-3 py-2 rounded-lg text-sm border ${tab === 'receivable' ? 'bg-gray-900 text-white' : ''}`}>Received – who paid us {t ? `(to receive ${inr(t.still_to_receive)})` : ''}</button>
      </div>
      {msg && <p role="status" className="text-sm text-emerald-800 bg-emerald-50 p-2 rounded-lg">{msg}</p>}
      {q.error ? <p className="text-sm text-red-600">Could not load. <button className="underline" onClick={() => q.refetch()}>Retry</button></p> : rows.length === 0 ? <p className="text-sm text-gray-400 py-6 text-center">{q.isLoading ? 'Loading…' : 'Nothing here yet.'}</p> : (
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-xs text-gray-500">
          <th className="py-1">{tab === 'payable' ? 'Supplier' : 'Customer'}</th><th>No.</th><th>Date</th><th>Total</th><th>{tab === 'payable' ? 'Paid' : 'Received'}</th><th>Balance</th><th>Status</th><th /></tr></thead>
          <tbody>{rows.map(r => (
            <tr key={r.id} className="border-t border-gray-50"><td className="py-1.5">{r.party}</td><td>{r.number}</td><td>{r.doc_date}</td><td>{inr(r.total_amount)}</td><td>{inr(r.paid_amount)}</td><td className="font-semibold">{inr(r.balance)}</td><td>{r.status}</td>
              <td><button className="text-xs text-blue-700 hover:underline" onClick={() => { setSel(r); setAmt(''); }}>Payments</button></td></tr>))}</tbody></table></div>)}

      {sel && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-xl p-5 w-full max-w-md space-y-3 max-h-[85vh] overflow-y-auto">
            <h3 className="font-semibold">{sel.party} · {sel.number}</h3>
            <p className="text-sm text-gray-600">Total {inr(sel.total_amount)} · balance {inr(sel.balance)}</p>
            <ul className="text-sm space-y-1">{(hist.data ?? []).map(s => (
              <li key={s.id} className={`flex items-center justify-between ${s.status === 'reversed' ? 'line-through text-gray-400' : ''}`}>
                <span>{s.paid_on} · {inr(s.amount)} {s.method ? `· ${s.method}` : ''} {s.reference ? `· ${s.reference}` : ''}</span>
                {s.status === 'posted' && <button className="text-xs text-red-700 hover:underline" onClick={() => { const reason = window.prompt('Reason for reversing this payment'); if (reason) act(() => api.post(`/api/v1/billing/settlements/${s.id}/reverse`, { reason }), 'Payment reversed').then(() => setSel(null)); }}>Reverse</button>}
              </li>))}{hist.data?.length === 0 && <li className="text-gray-400">No payments yet</li>}</ul>
            {sel.balance > 0 && sel.status !== 'draft' && (<div className="grid grid-cols-3 gap-2">
              <input className={inp} type="number" min="0" placeholder="Amount" value={amt} onChange={e => setAmt(e.target.value)} />
              <select className={inp} value={method} onChange={e => setMethod(e.target.value)}>{['cash', 'upi', 'bank transfer', 'cheque'].map(m => <option key={m}>{m}</option>)}</select>
              <input className={inp} placeholder="Reference" value={ref} onChange={e => setRef(e.target.value)} />
              <button disabled={!Number(amt)} className="col-span-3 px-3 py-2 text-sm bg-amber-600 text-white rounded-lg disabled:opacity-50"
                onClick={() => act(() => api.post(`/api/v1/billing/${sel.kind}/${sel.id}/settle`, { amount: Number(amt), method, reference: ref || undefined }), `${verb === 'Pay' ? 'Payment' : 'Receipt'} recorded`).then(() => setSel(null))}>{verb} {amt ? inr(Number(amt)) : ''}</button></div>)}
            <div className="flex justify-end"><button className="px-3 py-2 text-sm" onClick={() => setSel(null)}>Close</button></div>
          </div></div>)}
    </section>
  );
}
