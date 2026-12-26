'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';

const unwrap = (d: any) => d?.data ?? d;
const NAMES: Record<string, string> = { HR: 'Shed A – HR', LR: 'Shed B – LR', UNASSIGNED: 'Shed Not Assigned' };
const n = (v: unknown) => Number(v ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 1 });
const ymd = (d: Date) => d.toISOString().slice(0, 10);

function Range({ from, to, set }: { from: string; to: string; set: (f: string, t: string) => void }) {
  const cls = 'px-2 py-1 text-sm border border-gray-200 rounded-lg';
  return (
    <div className="flex items-center gap-2 text-sm text-gray-600">
      <input type="date" value={from} onChange={e => set(e.target.value, to)} className={cls} aria-label="From date" />
      <span>to</span>
      <input type="date" value={to} onChange={e => set(from, e.target.value)} className={cls} aria-label="To date" />
    </div>
  );
}

/** Milk (litres) by shed, from each cow's current shed. */
export function MilkByShedPanel() {
  const t = new Date();
  const [r, setR] = useState({ from: ymd(new Date(t.getFullYear(), t.getMonth(), 1)), to: ymd(t) });
  const q = useQuery({ queryKey: ['milk-by-shed', r], queryFn: () => api.get<any>(`/api/v1/dairy/milk-by-shed?from=${r.from}&to=${r.to}`).then(unwrap) });
  const d = q.data;
  return (
    <section className="bg-white rounded-xl border border-gray-100 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Milk production by shed (litres)</h2><Range {...r} set={(from, to) => setR({ from, to })} /></div>
      {q.error ? <p className="text-sm text-red-600">Could not load. <button className="underline" onClick={() => q.refetch()}>Retry</button></p> : !d ? <p className="text-sm text-gray-400">Loading…</p> : (
        <table className="w-full text-sm"><thead><tr className="text-left text-xs text-gray-500"><th className="py-1">Shed</th><th>Morning</th><th>Evening</th><th>Rejected</th><th>Net litres</th><th>Cows</th></tr></thead>
          <tbody>{Object.entries(d.sheds).map(([k, v]: any) => (
            <tr key={k} className="border-t border-gray-50"><td className="py-1.5">{NAMES[k]}</td><td>{n(v.morning)}</td><td>{n(v.evening)}</td><td>{n(v.rejected)}</td><td className="font-semibold">{n(v.net)}</td><td>{v.cows}</td></tr>))}
            <tr className="border-t font-semibold"><td className="py-1.5">Total</td><td colSpan={3} /><td>{n(d.total_net)}</td><td /></tr></tbody></table>)}
    </section>
  );
}

/** Shed-wise dung ledger in kg: opening + collected − sold − disposed = closing. */
export function DungLedgerPanel() {
  const t = new Date();
  const [r, setR] = useState({ from: ymd(new Date(t.getFullYear(), t.getMonth(), 1)), to: ymd(t) });
  const q = useQuery({ queryKey: ['dung-ledger', r], queryFn: () => api.get<any>(`/api/v1/dung/ledger?from=${r.from}&to=${r.to}`).then(unwrap) });
  const d = q.data;
  return (
    <section className="bg-white rounded-xl border border-gray-100 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Dung ledger by shed (kg)</h2><Range {...r} set={(from, to) => setR({ from, to })} /></div>
      {q.error ? <p className="text-sm text-red-600">Could not load. <button className="underline" onClick={() => q.refetch()}>Retry</button></p> : !d ? <p className="text-sm text-gray-400">Loading…</p> : (<>
        <table className="w-full text-sm"><thead><tr className="text-left text-xs text-gray-500"><th className="py-1">Shed</th><th>Opening</th><th>Collected</th><th>Sold</th><th>Disposed</th><th>Closing</th></tr></thead>
          <tbody>{Object.entries(d.sheds).map(([k, v]: any) => (
            <tr key={k} className="border-t border-gray-50"><td className="py-1.5">{NAMES[k]}</td><td>{n(v.opening)}</td><td>{n(v.collected)}</td><td>{n(v.sold)}</td><td>{n(v.disposed)}</td><td className="font-semibold">{n(v.closing)}</td></tr>))}</tbody></table>
        <p className="text-xs text-gray-400">Entries in bags, loads or trolleys cannot be converted to kg and are not counted here.</p></>)}
    </section>
  );
}
