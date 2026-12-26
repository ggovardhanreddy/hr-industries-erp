'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { Counter } from './motion';

/** Live figures straight from the database (public, read-only). Shows nothing rather than inventing numbers if the API is unreachable. */
export function LiveCounters() {
  const q = useQuery({ queryKey: ['about-shed-summary'], queryFn: () => api.get<any>('/api/v1/dairy/cows-shed-summary').then((d) => d?.data ?? d), retry: 1 });
  const d = q.data;
  if (!d) return null;
  const items = [{ label: 'Cows on the farm', value: d.total }, { label: 'Shed A – HR', value: d.HR }, { label: 'Shed B – LR', value: d.LR }];
  return (
    <dl className="grid grid-cols-3 gap-3 max-w-xl mt-8">
      {items.map((i) => (
        <div key={i.label} className="glass-light rounded-2xl px-4 py-3 text-center">
          <dd className="text-2xl sm:text-3xl font-bold text-[#142B45]"><Counter value={Number(i.value) || 0} /></dd>
          <dt className="text-[11px] uppercase tracking-wider text-[#6b5a2c]">{i.label}</dt>
        </div>))}
    </dl>
  );
}
