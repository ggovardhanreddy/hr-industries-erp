'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { PlusCircle, ArrowLeft, Search } from 'lucide-react';
import { api } from '@/lib/api/client';
import { AuthImage } from '@/components/shared/AuthImage';
import { AddCowModal } from './AddCowModal';

interface CowRow {
  id: string; cow_id: string; name?: string; ear_tag?: string; breed?: string;
  status?: string; shed?: string; photo_url?: string | null; lactation_no?: number;
}

export function CowsListClient({ initialCows }: { initialCows: CowRow[] }) {
  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [shed, setShed] = useState('');

  const { data: cows = [], isLoading, error, refetch } = useQuery({
    queryKey: ['cows'],
    queryFn: () => api.get<any>('/api/v1/dairy/cows').then(d => Array.isArray(d) ? d : (d as any)?.data ?? []),
    initialData: initialCows.length ? initialCows : undefined,
  });

  const list = cows as CowRow[];
  const sheds = [...new Set(list.map(c => c.shed).filter(Boolean))] as string[];
  const statuses = [...new Set(list.map(c => c.status).filter(Boolean))] as string[];
  const q = search.trim().toLowerCase();
  const filtered = list.filter(c =>
    (!q || [c.cow_id, c.name, c.ear_tag, c.breed].some(v => v?.toLowerCase().includes(q))) &&
    (!status || c.status === status) && (!shed || c.shed === shed));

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
            <p className="text-sm text-gray-500">{list.length} cows</p>
          </div>
          <button onClick={() => setShowAdd(true)} className="flex items-center gap-1.5 px-3 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-sm font-medium">
            <PlusCircle className="w-4 h-4" />Add Cow
          </button>
        </div>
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
          {sheds.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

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
                  <td className="px-4 py-3 text-gray-600">{c.shed || '—'}</td>
                  <td className="px-4 py-3 text-gray-600">{c.status || '—'}</td>
                  <td className="px-4 py-3 text-gray-600">{c.lactation_no ?? '—'}</td>
                  <td className="px-4 py-3"><Link href={`/dairy/cows/${c.id}`} className="text-xs text-[#176B4A] hover:underline">View</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showAdd && <AddCowModal onClose={() => { setShowAdd(false); refetch(); }} />}
    </div>
  );
}
