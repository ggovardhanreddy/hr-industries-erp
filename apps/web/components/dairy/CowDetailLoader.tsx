'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { api } from '@/lib/api/client';
import { CowDetailClient } from './CowDetailClient';

const list = (d: any) => (Array.isArray(d) ? d : d?.data ?? []);

/**
 * Fallback used when the server-side render could not reach the API: the browser loads the cow itself.
 * A genuine "Cow not found" from the API still shows a not-found message, never a blank page.
 */
export function CowDetailLoader({ cowId, serverReason }: { cowId: string; serverReason?: string }) {
  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ['cow-bootstrap', cowId],
    retry: 1,
    queryFn: async () => {
      const cow: any = await api.get<any>(`/api/v1/dairy/cows/${cowId}`);
      const [milk, health, breeding, calves] = await Promise.all([
        api.get<any>(`/api/v1/dairy/cows/${cowId}/milk`).catch(() => []),
        api.get<any>(`/api/v1/dairy/cows/${cowId}/health`).catch(() => []),
        api.get<any>(`/api/v1/dairy/cows/${cowId}/breeding`).catch(() => []),
        api.get<any>(`/api/v1/dairy/calves?mother_id=${cowId}`).catch(() => []),
      ]);
      return { cow: cow?.data ?? cow, milk: list(milk), health: list(health), breeding: list(breeding), calves: list(calves) };
    },
  });

  if (isLoading) return <div className="p-8 text-sm text-gray-400">Loading cow…</div>;

  if (error || !data) {
    const msg = (error as Error | null)?.message ?? 'Unknown error';
    const missing = /not found/i.test(msg);
    return (
      <div className="p-8 max-w-xl mx-auto text-center">
        <h1 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">{missing ? 'Cow not found' : 'Could not load this cow'}</h1>
        <p className="text-sm text-gray-500 mb-4">
          {missing ? 'No cow with this ID exists (it may have been removed).' : `${msg}. Your data is not affected.`}
        </p>
        {!missing && <button onClick={() => refetch()} className="text-sm text-[#176B4A] underline mr-3">Try again</button>}
        <Link href="/dairy/cows" className="text-sm text-[#176B4A] underline">Back to Cow Register</Link>
        {serverReason && <p className="mt-6 text-[11px] text-gray-300">server: {serverReason}</p>}
      </div>
    );
  }

  return (
    <CowDetailClient cowId={cowId} initialCow={data.cow} initialMilk={data.milk} initialHealth={data.health}
      initialBreeding={data.breeding} initialCalves={data.calves} />
  );
}
