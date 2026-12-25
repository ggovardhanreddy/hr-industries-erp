'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { Baby, PlusCircle, ArrowLeft, Search } from 'lucide-react';
import { api } from '@/lib/api/client';
import { cn, formatDate } from '@/lib/utils';
import { AddCalfModal } from './AddCalfModal';

interface CalfRecord {
  id: string;
  calf_id: string;
  name?: string;
  sex?: string;
  birth_date?: string;
  breed?: string;
  birth_weight?: number;
  shed?: string;
  status?: string;
  mother_id?: string;
  mother?: { name?: string; cow_id?: string };
}

function calcAge(dateStr?: string): string {
  if (!dateStr) return '—';
  const birth = new Date(dateStr);
  const now = new Date();
  const months = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth());
  if (months < 1) return 'Newborn';
  if (months < 24) return `${months} mo`;
  return `${Math.floor(months / 12)} yr`;
}

interface CalvesListClientProps {
  initialCalves: CalfRecord[];
}

export function CalvesListClient({ initialCalves }: CalvesListClientProps) {
  const [showAddCalf, setShowAddCalf] = useState(false);
  const [search, setSearch] = useState('');
  const [filterSex, setFilterSex] = useState('');
  const [filterShed, setFilterShed] = useState('');

  const { data: calves = [], isLoading } = useQuery({
    queryKey: ['calves-all'],
    queryFn: () => api.get<any>('/api/v1/dairy/calves').then(d => Array.isArray(d) ? d : (d as any)?.data ?? []),
    initialData: initialCalves,
  });

  const sheds = [...new Set((calves as CalfRecord[]).map(c => c.shed).filter(Boolean))] as string[];

  const filtered = (calves as CalfRecord[]).filter(c => {
    const matchSearch = !search ||
      (c.calf_id?.toLowerCase().includes(search.toLowerCase())) ||
      (c.name?.toLowerCase().includes(search.toLowerCase()));
    const matchSex = !filterSex || c.sex === filterSex;
    const matchShed = !filterShed || c.shed === filterShed;
    return matchSearch && matchSex && matchShed;
  });

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div>
        <Link href="/dairy" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 mb-4">
          <ArrowLeft className="w-4 h-4" />
          Back to Dairy
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center text-xl">🐄</div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Calves Register</h1>
              <p className="text-sm text-gray-500 dark:text-gray-400">{calves.length} calves registered</p>
            </div>
          </div>
          <button
            onClick={() => setShowAddCalf(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#176B4A] hover:bg-green-700 text-white rounded-lg text-sm font-medium transition-colors"
          >
            <PlusCircle className="w-4 h-4" />
            Add Calf
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search by ID or name…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#176B4A]"
          />
        </div>
        <select
          value={filterSex}
          onChange={e => setFilterSex(e.target.value)}
          className="px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-[#176B4A]"
        >
          <option value="">All sexes</option>
          <option value="female">Female</option>
          <option value="male">Male</option>
        </select>
        {sheds.length > 0 && (
          <select
            value={filterShed}
            onChange={e => setFilterShed(e.target.value)}
            className="px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-[#176B4A]"
          >
            <option value="">All sheds</option>
            {sheds.map(s => <option key={s} value={s}>Shed {s}</option>)}
          </select>
        )}
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
        {isLoading ? (
          <div className="p-6 space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="animate-pulse h-12 bg-gray-100 dark:bg-gray-800 rounded" />
            ))}
          </div>
        ) : filtered.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 dark:border-gray-800 text-xs text-gray-400">
                  <th className="text-left px-4 py-3">Calf ID</th>
                  <th className="text-left px-3 py-3">Name</th>
                  <th className="text-left px-3 py-3">Sex</th>
                  <th className="text-left px-3 py-3">Age</th>
                  <th className="text-left px-3 py-3">Mother</th>
                  <th className="text-left px-3 py-3">Shed</th>
                  <th className="text-left px-3 py-3">Status</th>
                  <th className="text-left px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                {filtered.map((calf) => (
                  <tr key={calf.id} className="hover:bg-amber-50 dark:hover:bg-amber-900/10 transition-colors">
                    <td className="px-4 py-3">
                      <Link href={`/dairy/calves/${calf.id}`} className="font-mono text-xs text-[#176B4A] hover:underline">
                        {calf.calf_id}
                      </Link>
                    </td>
                    <td className="px-3 py-3 font-medium text-gray-900 dark:text-white">{calf.name || '—'}</td>
                    <td className="px-3 py-3">
                      <span className={cn(
                        'text-xs px-2 py-0.5 rounded-full font-medium',
                        calf.sex === 'female' ? 'bg-pink-100 text-pink-700' : calf.sex === 'male' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-500'
                      )}>
                        {calf.sex ?? '—'}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-gray-500">{calcAge(calf.birth_date)}</td>
                    <td className="px-3 py-3">
                      {calf.mother_id ? (
                        <Link href={`/dairy/cows/${calf.mother_id}`} className="text-xs text-amber-600 hover:underline">
                          {calf.mother?.name || calf.mother?.cow_id || calf.mother_id}
                        </Link>
                      ) : '—'}
                    </td>
                    <td className="px-3 py-3 text-gray-500">{calf.shed ?? '—'}</td>
                    <td className="px-3 py-3">
                      <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700">
                        {calf.status ?? 'active'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <Link href={`/dairy/calves/${calf.id}`} className="text-xs text-[#176B4A] hover:underline">
                        View →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center">
            <Baby className="w-12 h-12 text-gray-200 dark:text-gray-700 mx-auto mb-3" />
            <p className="text-sm text-gray-400 mb-3">
              {search || filterSex || filterShed ? 'No calves match your filters' : 'No calves registered yet'}
            </p>
            {!search && !filterSex && !filterShed && (
              <button onClick={() => setShowAddCalf(true)} className="text-sm text-[#176B4A] hover:underline">
                Register first calf
              </button>
            )}
          </div>
        )}
      </div>

      {/* Modal */}
      {showAddCalf && <AddCalfModal onClose={() => setShowAddCalf(false)} />}
    </div>
  );
}
