'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { PlusCircle, ArrowLeft, Search, Pencil, Archive, ArchiveRestore } from 'lucide-react';
import { useAdminAuth } from '@/components/auth/AdminAuth';
import { CowArchiveDialog } from './CowArchiveDialog';
import { EditCowModal } from './EditCowModal';
import { api } from '@/lib/api/client';
import { AuthImage } from '@/components/shared/AuthImage';
import { AddCowModal } from './AddCowModal';
import { SHEDS, shedLabel, isAssigned } from '@/lib/sheds';

interface CowRow {
  id: string; cow_id: string; name?: string; ear_tag?: string; breed?: string;
  status?: string; shed?: string; photo_url?: string | null; lactation_no?: number;
}

export function CowsListClient({ initialCows }: { initialCows: CowRow[] }) {
  const { requireAdmin, admin } = useAdminAuth();
  const [view, setView] = useState<'active' | 'archived'>('active');
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<CowRow | null>(null);
  const [deleting, setDeleting] = useState<CowRow | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [shed, setShed] = useState('');
  const [tab, setTab] = useState<'all' | 'HR' | 'LR'>('all');
  const [transfer, setTransfer] = useState<CowRow | null>(null);
  const [tShed, setTShed] = useState('HR');
  const [tReason, setTReason] = useState('');

  const { data: cows = [], isLoading, error, refetch } = useQuery({
    queryKey: ['cows', view],
    queryFn: () => api.get<any>(`/api/v1/dairy/cows${view === 'archived' ? '?archived=true' : ''}`).then(d => Array.isArray(d) ? d : (d as any)?.data ?? []),
    initialData: view === 'active' && initialCows.length ? initialCows : undefined,
    enabled: view === 'active' || !!admin,
  });
  const gated = (fn: () => void) => async () => { if (await requireAdmin()) fn(); };
  const restore = async (c: CowRow) => {
    try { await api.post(`/api/v1/dairy/cows/${c.id}/restore`, {}); setNotice(`${c.name || c.cow_id} restored`); refetch(); }
    catch (e: any) { setNotice(e.message || 'Could not restore'); }
  };

  const list = cows as CowRow[];
  const counts = { all: list.length, HR: list.filter(c => c.shed === 'HR').length, LR: list.filter(c => c.shed === 'LR').length, none: list.filter(c => !isAssigned(c.shed)).length };
  const statuses = [...new Set(list.map(c => c.status).filter(Boolean))] as string[];
  const q = search.trim().toLowerCase();
  const filtered = list.filter(c =>
    (!q || [c.cow_id, c.name, c.ear_tag, c.breed].some(v => v?.toLowerCase().includes(q))) &&
    (!status || c.status === status) && (tab === 'all' || c.shed === tab) && (!shed || (shed === 'NONE' ? !isAssigned(c.shed) : c.shed === shed)));

  const sel = 'px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800';

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
      <div>
        <Link href="/dairy" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 mb-4">
          <ArrowLeft className="w-4 h-4" />Back to Dairy
        </Link>
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Cow Register</h1>
            <p className="text-sm text-gray-500">{list.length} {view === 'archived' ? 'archived' : ''} cows</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border border-gray-200 overflow-hidden text-sm">
              <button onClick={() => setView('active')} className={`px-3 py-2 ${view === 'active' ? 'bg-gray-900 text-white' : 'bg-white text-gray-600'}`}>Active</button>
              <button onClick={gated(() => setView('archived'))} className={`px-3 py-2 ${view === 'archived' ? 'bg-gray-900 text-white' : 'bg-white text-gray-600'}`}>Archived</button>
            </div>
            <button onClick={gated(() => setShowAdd(true))} className="flex items-center gap-1.5 px-3 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-sm font-medium">
              <PlusCircle className="w-4 h-4" />Add Cow
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Sheds">
        {([['all', 'All Cows', counts.all], ['HR', 'Shed A – HR', counts.HR], ['LR', 'Shed B – LR', counts.LR]] as const).map(([k, label, n]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`px-4 py-2 rounded-lg text-sm font-medium border ${tab === k ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-700 border-gray-200'}`}>
            {label} <span className="opacity-70">({n})</span>
          </button>
        ))}
        {counts.none > 0 && <span className="px-3 py-2 text-xs text-amber-700 bg-amber-50 rounded-lg">{counts.none} not assigned to a shed – use “Assign shed” after checking the cow</span>}
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search ID, name, ear tag, breed"
            className={`${sel} pl-9 w-72`} />
        </div>
        <select value={status} onChange={e => setStatus(e.target.value)} className={sel}>
          <option value="">All statuses</option>
          {statuses.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={shed} onChange={e => setShed(e.target.value)} className={sel}>
          <option value="">All sheds</option>
          {SHEDS.map(s => <option key={s.code} value={s.code}>{s.label}</option>)}
          <option value="NONE">Shed Not Assigned</option>
        </select>
      </div>

      {notice && <p role="status" className="text-sm text-emerald-800 bg-emerald-50 p-3 rounded-lg">{notice}</p>}

      {error && (
        <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
          Could not load cows. <button className="underline" onClick={() => refetch()}>Retry</button>
        </p>
      )}

      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-x-auto">
        {isLoading && !list.length ? (
          <div className="p-6 text-sm text-gray-400">Loading…</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-gray-400">{list.length ? 'No cows match the filters' : 'No cows registered yet'}</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left border-b border-gray-100 dark:border-gray-800 text-xs text-gray-500">
                <th className="px-4 py-3">Cow</th><th className="px-4 py-3">Ear tag</th><th className="px-4 py-3">Breed</th>
                <th className="px-4 py-3">Shed</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Lactation</th><th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
              {filtered.map(c => (
                <tr key={c.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                  <td className="px-4 py-3">
                    <Link href={`/dairy/cows/${c.id}`} className="flex items-center gap-3">
                      <AuthImage src={c.photo_url} alt={c.name || c.cow_id} className="w-9 h-9 rounded-full object-cover"
                        fallback={<div className="w-9 h-9 rounded-full bg-amber-50 flex items-center justify-center">🐄</div>} />
                      <div>
                        <p className="font-medium text-gray-900 dark:text-white">{c.name || c.cow_id}</p>
                        <p className="text-xs text-gray-400 font-mono">{c.cow_id}</p>
                      </div>
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{c.ear_tag || '—'}</td>
                  <td className="px-4 py-3 text-gray-600">{c.breed || '—'}</td>
                  <td className={`px-4 py-3 ${isAssigned(c.shed) ? 'text-gray-600' : 'text-amber-700'}`}>{shedLabel(c.shed)}</td>
                  <td className="px-4 py-3 text-gray-600">{c.status || '—'}</td>
                  <td className="px-4 py-3 text-gray-600">{c.lactation_no ?? '—'}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3 text-xs whitespace-nowrap">
                      {view === 'active' ? (<>
                        <Link href={`/dairy/cows/${c.id}`} className="text-[#176B4A] hover:underline">View</Link>
                        <button onClick={gated(() => { setTShed(c.shed === 'HR' ? 'LR' : 'HR'); setTReason(''); setTransfer(c); })} className="text-blue-700 hover:underline">{isAssigned(c.shed) ? 'Transfer shed' : 'Assign shed'}</button>
                        <button onClick={gated(() => setEditing(c))} className="inline-flex items-center gap-1 text-gray-600 hover:text-gray-900"><Pencil className="w-3.5 h-3.5" />Edit</button>
                        <button onClick={gated(() => setDeleting(c))} className="inline-flex items-center gap-1 text-red-600 hover:text-red-800"><Archive className="w-3.5 h-3.5" />Delete</button>
                      </>) : (
                        <button onClick={() => restore(c)} className="inline-flex items-center gap-1 text-[#176B4A] hover:underline"><ArchiveRestore className="w-3.5 h-3.5" />Restore</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {transfer && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-xl p-5 w-full max-w-sm space-y-3">
            <h2 className="font-semibold">{isAssigned(transfer.shed) ? 'Transfer' : 'Assign'} {transfer.name || transfer.cow_id}</h2>
            <p className="text-xs text-gray-500">Current: {shedLabel(transfer.shed)}</p>
            <select value={tShed} onChange={e => setTShed(e.target.value)} className={sel + ' w-full'}>
              {SHEDS.map(s => <option key={s.code} value={s.code}>{s.label}</option>)}
            </select>
            <input value={tReason} onChange={e => setTReason(e.target.value)} placeholder="Reason" className={sel + ' w-full'} />
            <div className="flex justify-end gap-2">
              <button className="px-3 py-2 text-sm" onClick={() => setTransfer(null)}>Cancel</button>
              <button className="px-3 py-2 text-sm bg-amber-600 text-white rounded-lg" onClick={async () => {
                try { await api.post(`/api/v1/dairy/cows/${transfer.id}/transfer-shed`, { new_shed: tShed, reason: tReason || undefined }); setNotice('Shed updated'); setTransfer(null); refetch(); }
                catch (e: any) { setNotice(e.message || 'Could not update shed'); setTransfer(null); }
              }}>Save</button>
            </div>
          </div>
        </div>
      )}
      {editing && <EditCowModal cow={editing as any} onClose={() => { setEditing(null); refetch(); }} />}
      {deleting && <CowArchiveDialog cow={deleting} onClose={() => setDeleting(null)} onDone={(k) => { setNotice(`${deleting.name || deleting.cow_id} ${k}`); setDeleting(null); refetch(); }} />}
      {showAdd && <AddCowModal onClose={() => { setShowAdd(false); refetch(); }} />}
    </div>
  );
}
