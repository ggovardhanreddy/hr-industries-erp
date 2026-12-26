export const runtime = 'edge';

import { redirect, notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getServerUser, serverApi, ApiError } from '@/lib/api/server';
import { CowDetailClient } from '@/components/dairy/CowDetailClient';

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  try {
    const data = await serverApi<any>(`/api/v1/dairy/cows/${id}`);
    const cow = (data as any)?.data ?? data;
    const name = cow?.name || cow?.cow_id || id;
    return { title: `${name} | HR Farms` };
  } catch {
    return { title: `Cow ${id} | HR Farms` };
  }
}

export default async function CowDetailPage({ params }: PageProps) {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');

  const { id } = await params;

  const [cowResult, milkResult, healthResult, breedingResult, calvesResult] = await Promise.allSettled([
    serverApi<any>(`/api/v1/dairy/cows/${id}`),
    serverApi<any>(`/api/v1/dairy/cows/${id}/milk`),
    serverApi<any>(`/api/v1/dairy/cows/${id}/health`),
    serverApi<any>(`/api/v1/dairy/cows/${id}/breeding`),
    serverApi<any>(`/api/v1/dairy/calves?mother_id=${id}`),
  ]);

  if (cowResult.status === 'rejected') {
    const reason = cowResult.reason;
    // Only a genuine "cow does not exist" answer from the API is a 404.
    if (reason instanceof ApiError && reason.status === 404) notFound();
    // Anything else (API outage, timeout) is not a missing page: say so honestly.
    return (
      <div className="p-8 max-w-xl mx-auto text-center">
        <h1 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Could not load this cow right now</h1>
        <p className="text-sm text-gray-500 mb-4">The server could not reach the farm database. Your data is not affected. Please refresh in a moment.</p>
        <a href={`/dairy/cows/${id}`} className="text-sm text-[#176B4A] underline">Try again</a>
        {' · '}
        <a href="/dairy/cows" className="text-sm text-[#176B4A] underline">Back to Cow Register</a>
      </div>
    );
  }

  const cowData = cowResult.value;
  const cow = (cowData as any)?.data ?? cowData;

  const milkData = milkResult.status === 'fulfilled' ? milkResult.value : null;
  const milkRecords = Array.isArray(milkData) ? milkData : (milkData as any)?.data ?? [];

  const healthData = healthResult.status === 'fulfilled' ? healthResult.value : null;
  const healthRecords = Array.isArray(healthData) ? healthData : (healthData as any)?.data ?? [];

  const breedingData = breedingResult.status === 'fulfilled' ? breedingResult.value : null;
  const breedingRecords = Array.isArray(breedingData) ? breedingData : (breedingData as any)?.data ?? [];

  const calvesData = calvesResult.status === 'fulfilled' ? calvesResult.value : null;
  const initialCalves = Array.isArray(calvesData) ? calvesData : (calvesData as any)?.data ?? [];

  return (
    <CowDetailClient
      cowId={id}
      initialCow={cow}
      initialMilk={milkRecords}
      initialHealth={healthRecords}
      initialBreeding={breedingRecords}
      initialCalves={initialCalves}
    />
  );
}
