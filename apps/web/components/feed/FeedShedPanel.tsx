'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRightLeft, X } from 'lucide-react';
import { api } from '@/lib/api/client';
import { SHEDS } from '@/lib/sheds';

const fmt = (n: number) => new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(n);
const body = (r: any) => (r && typeof r === 'object' && 'data' in r ? r.data : r);

/** Feed stock per shed (A – HR, B – LR) plus stock that is not yet allocated, with a transfer action. */
export function FeedShedPanel() {
  const qc = useQueryClient();
  const [t, setT] = useState<any | null>(null);
  const { data } = useQuery({ queryKey: ['feed-shed-stock'], queryFn: () => api.get<any>('/api/v1/feed/shed-stock'), refetchInterval: 30000 });
  const rows: any[] = body(data) ?? [];
  if (rows.length === 0) return null;
  const hasUnallocated = rows.some(r => Number(r.unallocated) > 0);

  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-4">
      <h3 className="font-semibold text-sm text-gray-900 dark:text-white mb-1">Stock by shed</h3>
      {hasUnallocated && <p className="text-xs text-amber-700 bg-amber-50 rounded p-2 mb-2">Some stock is not allocated to a shed yet. Use Transfer to move it into Shed A – HR or Shed B – LR before it can be fed out.</p>}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-gray-500 border-b border-gray-100 dark:border-gray-800">
            <th className="py-2">Feed</th><th className="text-right">Shed A – HR</th><th className="text-right">Shed B – LR</th><th className="text-right">Not allocated</th><th className="text-right">Total</th><th /></tr></thead>
          <tbody>{rows.map(r => (
            <tr key={r.feed_item_id} className="border-b border-gray-50 dark:border-gray-800">
              <td className="py-2 font-medium">{r.name}</td>
              <td className="text-right font-mono">{fmt(r.hr)} <span className="text-xs text-gray-400">{r.unit}</span></td>
              <td className="text-right font-mono">{fmt(r.lr)} <span className="text-xs text-gray-400">{r.unit}</span></td>
              <td className={`text-right font-mono ${Number(r.unallocated) > 0 ? 'text-amber-700' : 'text-gray-400'}`}>{fmt(r.unallocated)}</td>
              <td className="text-right font-mono font-semibold">{fmt(r.total)}{!r.reconciled && <span className="ml-1 text-red-600" title="Shed totals do not add up to the item total">!</span>}</td>
              <td className="text-right"><button onClick={() => setT(r)} className="inline-flex items-center gap-1 px-2 py-1 text-xs text-[#176B4A] bg-green-50 rounded-md"><ArrowRightLeft className="w-3 h-3" />Transfer</button></td>
            </tr>))}</tbody>
        </table>
      </div>
      {t && <TransferDialog row={t} onClose={(saved) => { setT(null); if (saved) { qc.invalidateQueries({ queryKey: ['feed-shed-stock'] }); qc.invalidateQueries({ queryKey: ['feed-items'] }); } }} />}
    </div>
  );
}

function TransferDialog({ row, onClose }: { row: any; onClose: (saved?: boolean) => void }) {
  const [from, setFrom] = useState(Number(row.unallocated) > 0 ? 'NONE' : 'HR');
  const [to, setTo] = useState('HR');
  const [qty, setQty] = useState('');
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const avail = from === 'NONE' ? row.unallocated : from === 'HR' ? row.hr : row.lr;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(qty);
    if (!(n > 0)) { setErr('Enter a quantity above zero'); return; }
    if (n > Number(avail)) { setErr(`Only ${avail} ${row.unit} available there`); return; }
    if (from === to) { setErr('Choose two different sheds'); return; }
    setBusy(true); setErr('');
    try { await api.post('/api/v1/feed/transfer', { feed_item_id: row.feed_item_id, from_shed: from, to_shed: to, quantity: n, reason: reason || undefined }); onClose(true); }
    catch (x: any) { setErr(x.message || 'Transfer failed'); } finally { setBusy(false); }
  };
  const cls = 'w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800';
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <form onSubmit={submit} className="bg-white dark:bg-gray-900 rounded-xl shadow-xl w-full max-w-sm p-5 space-y-3">
        <div className="flex justify-between items-center"><h3 className="font-semibold">Transfer {row.name}</h3><button type="button" onClick={() => onClose()} aria-label="Close"><X className="w-4 h-4" /></button></div>
        {err && <p className="text-sm text-red-600 bg-red-50 p-2 rounded">{err}</p>}
        <label className="text-xs text-gray-500">From</label>
        <select className={cls} value={from} onChange={e => setFrom(e.target.value)}>
          <option value="NONE">Not allocated ({fmt(row.unallocated)})</option>
          {SHEDS.map(s => <option key={s.code} value={s.code}>{s.label} ({fmt(s.code === 'HR' ? row.hr : row.lr)})</option>)}
        </select>
        <label className="text-xs text-gray-500">To</label>
        <select className={cls} value={to} onChange={e => setTo(e.target.value)}>{SHEDS.map(s => <option key={s.code} value={s.code}>{s.label}</option>)}</select>
        <input type="number" min="0" step="any" className={cls} value={qty} onChange={e => setQty(e.target.value)} placeholder={`Quantity (${row.unit})`} />
        <input className={cls} value={reason} onChange={e => setReason(e.target.value)} placeholder="Reason (optional)" />
        <div className="flex justify-end gap-2"><button type="button" onClick={() => onClose()} className="px-3 py-2 text-sm">Cancel</button>
          <button disabled={busy} className="px-4 py-2 text-sm bg-[#176B4A] text-white rounded-lg disabled:opacity-50">{busy ? 'Moving…' : 'Transfer'}</button></div>
      </form>
    </div>
  );
}
