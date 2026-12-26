export const runtime = 'edge';

import { redirect, notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getServerUser, serverApi, isMissing, ApiError } from '@/lib/api/server';
import { LoadFailure } from '@/components/shared/LoadFailure';
import { CalfDetailClient } from '@/components/dairy/CalfDetailClient';

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  try {
    const data = await serverApi<any>(`/api/v1/dairy/calves/${id}`);
    const calf = (data as any)?.data ?? data;
    const name = calf?.name || calf?.calf_id || id;
    return { title: `${name} | HR Farms` };
  } catch {
    return { title: `Calf ${id} | HR Farms` };
  }
}

export default async function CalfDetailPage({ params }: PageProps) {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');

  const { id } = await params;

  const [calfResult, weightsResult, feedingResult, healthResult] = await Promise.allSettled([
    serverApi<any>(`/api/v1/dairy/calves/${id}`),
    serverApi<any>(`/api/v1/dairy/calves/${id}/weights`),
    serverApi<any>(`/api/v1/dairy/calves/${id}/feeding`),
    serverApi<any>(`/api/v1/dairy/calves/${id}/health`),
  ]);

  if (calfResult.status === 'rejected') {
    if (isMissing(calfResult.reason)) notFound();
    const r: any = calfResult.reason;
    return <LoadFailure what="calf" reason={r instanceof ApiError ? `${r.status} ${r.message}` : String(r?.message ?? r)} backHref="/dairy/calves" backLabel="Back to Calves" />;
  }

  const calfData = calfResult.value;
  const calf = (calfData as any)?.data ?? calfData;

  const toArr = (r: PromiseSettledResult<any>) =>
    r.status === 'fulfilled' ? (Array.isArray(r.value) ? r.value : (r.value as any)?.data ?? []) : [];

  return (
    <CalfDetailClient
      calfId={id}
      initialCalf={calf}
      initialWeights={toArr(weightsResult)}
      initialFeeding={toArr(feedingResult)}
      initialHealth={toArr(healthResult)}
    />
  );
}
