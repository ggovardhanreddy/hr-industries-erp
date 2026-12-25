'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Badge, Card, Empty, Input, PageHeader, rows } from './farm-ui';

export function GlobalSearchView() {
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => { const t = setTimeout(() => setQ(text.trim()), 300); return () => clearTimeout(t); }, [text]);

  const { data, isFetching, error } = useQuery({
    queryKey: ['search', q],
    queryFn: () => api.get<any>(`/api/v1/search?q=${encodeURIComponent(q)}`),
    enabled: q.length >= 2,
  });
  const hits = rows<any>(data);
  const groups = hits.reduce((m: Record<string, any[]>, h) => { (m[h.type] ??= []).push(h); return m; }, {});

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-3xl mx-auto">
      <PageHeader title="Search" subtitle="Cows, calves, ear tags, medicines, feed, suppliers, purchases, employees, tasks, health notes and documents." />
      <div className="relative">
        <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <Input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Search by name, ear tag, breed, shed, PO number…" className="pl-9" />
      </div>
      {q.length < 2 ? <Empty message="Type at least 2 characters." /> :
        error ? <p className="text-sm text-red-600">{(error as Error).message}</p> :
        isFetching && hits.length === 0 ? <Empty message="Searching…" /> :
        hits.length === 0 ? <Empty message={`No results for “${q}”.`} /> : (
          <div className="space-y-4">
            {Object.entries(groups).map(([type, items]) => (
              <Card key={type} title={`${type} (${items.length})`}>
                <ul className="divide-y divide-gray-50 dark:divide-gray-800">
                  {items.map((h) => (
                    <li key={`${h.type}-${h.id}`}>
                      <Link href={h.href} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-800/50">
                        <div className="min-w-0"><p className="text-sm font-medium truncate">{h.title}</p>{h.subtitle && <p className="text-xs text-gray-500 truncate">{h.subtitle}</p>}</div>
                        <Badge>{h.type}</Badge>
                      </Link>
                    </li>))}
                </ul>
              </Card>))}
          </div>)}
    </div>
  );
}
