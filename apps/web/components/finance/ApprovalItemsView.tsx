'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search } from 'lucide-react';
import { api } from '@/lib/api/client';
import { useAdminAuth } from '@/components/auth/AdminAuth';

interface Item {
  id: string; title: string; approval_type: string; module?: string; description?: string; amount?: number;
  requested_by: string; request_date: string; status: Status; approver?: string; decision_date?: string; remarks?: string;
}
interface Detail extends Item { history: { id: string; action: string; from_status?: string; to_status?: string; actor?: string; remarks?: string; created_at: string }[] }
type Status = 'draft' | 'submitted' | 'approved' | 'rejected' | 'cancelled';

const TYPES = ['purchase', 'expense', 'payment', 'leave', 'salary', 'stock adjustment', 'other'];
const MODULES = ['dairy', 'medicines', 'feed', 'purchasing', 'employees', 'poultry', 'paper', 'bills'];
const BADGE: Record<Status, string> = {
  draft: 'bg-gray-100 text-gray-700', submitted: 'bg-blue-100 text-blue-800', approved: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-red-100 text-red-800', cancelled: 'bg-amber-100 text-amber-800',
};
const inr = (n?: number | null) => (n == null ? '—' : `₹${Number(n).toLocaleString('en-IN')}`);
const unwrap = (d: any) => (Array.isArray(d) ? d : d?.data ?? d);

export function ApprovalItemsView() {
  const { requireAdmin } = useAdminAuth();
  const qc = useQueryClient();
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const [q, setQ] = useState('');
  const [form, setForm] = useState<Partial<Item> | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const qs = new URLSearchParams(Object.entries({ status, type, q }).filter(([, v]) => v) as [string, string][]).toString();
  const list = useQuery({ queryKey: ['approval-items', qs], queryFn: () => api.get<any>(`/api/v1/approval-items${qs ? `?${qs}` : ''}`).then(unwrap) });
  const detail = useQuery({ queryKey: ['approval-item', openId], enabled: !!openId, queryFn: () => api.get<any>(`/api/v1/approval-items/${openId}`).then(unwrap) as Promise<Detail> });
  const refresh = () => { qc.invalidateQueries({ queryKey: ['approval-items'] }); qc.invalidateQueries({ queryKey: ['approval-item'] }); };

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    if (!(await requireAdmin())) return;
    try { await fn(); setMsg(ok); refresh(); } catch (e: any) { setMsg(e.message || 'Action failed'); }
  };
  const act = (id: string, action: string, ask?: string) => {
    let remarks: string | undefined;
    if (ask) { remarks = window.prompt(ask) ?? undefined; if (remarks === undefined) return; }
    return run(() => api.post(`/api/v1/approval-items/${id}/${action}`, { remarks }), ({ submit: 'Approval submitted', approve: 'Approved', reject: 'Rejected', cancel: 'Approval cancelled' } as Record<string, string>)[action]);
  };
  const save = () => run(async () => {
    const f = form!; const body = { title: f.title, approval_type: f.approval_type || 'other', module: f.module || undefined, description: f.description || undefined, amount: f.amount === undefined || (f.amount as any) === '' ? undefined : Number(f.amount) };
    if (f.id) await api.patch(`/api/v1/approval-items/${f.id}`, body); else await api.post('/api/v1/approval-items', body);
    setForm(null);
  }, form?.id ? 'Draft saved' : 'Draft created');

  const cell = 'px-4 py-3';
  const inp = 'w-full px-3 py-2 text-sm border border-gray-200 rounded-lg';
  const items = (list.data ?? []) as Item[];
  const d = detail.data;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative"><Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search title, requester" className={`${inp} pl-9 w-64`} /></div>
        <select value={status} onChange={e => setStatus(e.target.value)} className={`${inp} w-40`}>
          <option value="">All statuses</option>{(['draft', 'submitted', 'approved', 'rejected', 'cancelled'] as const).map(s => <option key={s}>{s}</option>)}
        </select>
        <select value={type} onChange={e => setType(e.target.value)} className={`${inp} w-44`}>
          <option value="">All types</option>{TYPES.map(s => <option key={s}>{s}</option>)}
        </select>
        <button onClick={async () => { if (await requireAdmin()) setForm({ approval_type: 'purchase' }); }} className="ml-auto inline-flex items-center gap-1.5 px-3 py-2 bg-amber-600 text-white rounded-lg text-sm font-medium"><Plus className="w-4 h-4" />New approval</button>
      </div>
      {msg && <p role="status" className="text-sm text-emerald-800 bg-emerald-50 p-3 rounded-lg">{msg}</p>}
      {list.error && <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">Could not load approvals. <button className="underline" onClick={() => list.refetch()}>Retry</button></p>}

      <div className="bg-white rounded-xl border border-gray-100 overflow-x-auto">
        {items.length === 0 ? <p className="p-10 text-center text-sm text-gray-400">{list.isLoading ? 'Loading…' : 'No approvals match. Use “New approval” to add one.'}</p> : (
          <table className="w-full text-sm"><thead><tr className="text-left text-xs text-gray-500 border-b">
            <th className={cell}>Title</th><th className={cell}>Type</th><th className={cell}>Amount</th><th className={cell}>Requested by</th><th className={cell}>Date</th><th className={cell}>Status</th><th className={cell} /></tr></thead>
            <tbody className="divide-y divide-gray-50">{items.map(i => (
              <tr key={i.id} className="hover:bg-gray-50">
                <td className={cell}><button className="font-medium text-left hover:underline" onClick={() => setOpenId(i.id)}>{i.title}</button><p className="text-xs text-gray-400">{i.module}</p></td>
                <td className={cell}>{i.approval_type}</td><td className={cell}>{inr(i.amount)}</td><td className={cell}>{i.requested_by}</td><td className={cell}>{i.request_date}</td>
                <td className={cell}><span className={`px-2 py-0.5 rounded-full text-xs ${BADGE[i.status]}`}>{i.status}</span></td>
                <td className={`${cell} whitespace-nowrap text-xs space-x-3`}>
                  <button className="text-gray-600 hover:underline" onClick={() => setOpenId(i.id)}>Details</button>
                  {i.status === 'draft' && <><button className="text-gray-600 hover:underline" onClick={async () => { if (await requireAdmin()) setForm(i); }}>Edit</button>
                    <button className="text-blue-700 hover:underline" onClick={() => act(i.id, 'submit')}>Submit</button></>}
                  {i.status === 'submitted' && <><button className="text-emerald-700 hover:underline" onClick={() => act(i.id, 'approve', 'Remarks (optional)')}>Approve</button>
                    <button className="text-red-700 hover:underline" onClick={() => act(i.id, 'reject', 'Reason for rejection (required)')}>Reject</button></>}
                  {(i.status === 'draft' || i.status === 'submitted') && <button className="text-amber-700 hover:underline" onClick={() => act(i.id, 'cancel', 'Reason for cancelling (optional)')}>Cancel</button>}
                </td></tr>))}</tbody></table>)}
      </div>

      {form && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-xl p-5 w-full max-w-md space-y-3">
            <h2 className="font-semibold">{form.id ? 'Edit draft' : 'New approval'}</h2>
            <input className={inp} placeholder="Title *" value={form.title ?? ''} onChange={e => setForm({ ...form, title: e.target.value })} />
            <div className="grid grid-cols-2 gap-3">
              <select className={inp} value={form.approval_type ?? 'other'} onChange={e => setForm({ ...form, approval_type: e.target.value })}>{TYPES.map(t => <option key={t}>{t}</option>)}</select>
              <select className={inp} value={form.module ?? ''} onChange={e => setForm({ ...form, module: e.target.value })}><option value="">Module…</option>{MODULES.map(t => <option key={t}>{t}</option>)}</select>
            </div>
            <input className={inp} type="number" min="0" placeholder="Amount (₹)" value={form.amount ?? ''} onChange={e => setForm({ ...form, amount: e.target.value as any })} />
            <textarea className={inp} rows={3} placeholder="Description" value={form.description ?? ''} onChange={e => setForm({ ...form, description: e.target.value })} />
            <div className="flex justify-end gap-2"><button className="px-3 py-2 text-sm" onClick={() => setForm(null)}>Cancel</button>
              <button disabled={!form.title?.trim()} className="px-3 py-2 text-sm bg-amber-600 text-white rounded-lg disabled:opacity-50" onClick={save}>Save draft</button></div>
          </div></div>)}

      {openId && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-xl p-5 w-full max-w-lg max-h-[85vh] overflow-y-auto space-y-3">
            {!d ? <p className="text-sm text-gray-500">Loading…</p> : <>
              <div className="flex items-start justify-between"><h2 className="font-semibold">{d.title}</h2><span className={`px-2 py-0.5 rounded-full text-xs ${BADGE[d.status]}`}>{d.status}</span></div>
              <dl className="grid grid-cols-2 gap-2 text-sm">
                <dt className="text-gray-500">Type</dt><dd>{d.approval_type}</dd><dt className="text-gray-500">Module</dt><dd>{d.module || '—'}</dd>
                <dt className="text-gray-500">Amount</dt><dd>{inr(d.amount)}</dd><dt className="text-gray-500">Requested by</dt><dd>{d.requested_by} · {d.request_date}</dd>
                <dt className="text-gray-500">Approver</dt><dd>{d.approver || '—'}{d.decision_date ? ` · ${d.decision_date}` : ''}</dd><dt className="text-gray-500">Remarks</dt><dd>{d.remarks || '—'}</dd>
              </dl>
              {d.description && <p className="text-sm text-gray-700 whitespace-pre-wrap">{d.description}</p>}
              <h3 className="text-sm font-semibold pt-2">History</h3>
              <ol className="text-xs text-gray-600 space-y-1">{d.history.map(h => <li key={h.id}>{h.created_at.slice(0, 16).replace('T', ' ')} UTC · <b>{h.action}</b> by {h.actor}{h.remarks ? ` — ${h.remarks}` : ''}</li>)}</ol>
            </>}
            <div className="flex justify-end"><button className="px-3 py-2 text-sm" onClick={() => setOpenId(null)}>Close</button></div>
          </div></div>)}
    </div>
  );
}
