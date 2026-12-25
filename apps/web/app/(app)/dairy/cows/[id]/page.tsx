export const runtime = 'edge';

import { redirect, notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getServerUser, serverApi } from '@/lib/api/server';
import { CowDetailClient } from '@/components/dairy/CowDetailClient';

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  return { title: `Cow ${id} – HR Dairy` };
}

export default async function CowDetailPage({ params }: PageProps) {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');

  const { id } = await params;

  // Fetch all data in parallel
  const [cowResult, milkResult, healthResult, breedingResult] = await Promise.allSettled([
    serverApi<any>(`/api/v1/dairy/cows/${id}`),
    serverApi<any>(`/api/v1/dairy/cows/${id}/milk`),
    serverApi<any>(`/api/v1/dairy/cows/${id}/health`),
    serverApi<any>(`/api/v1/dairy/cows/${id}/breeding`),
  ]);

  if (cowResult.status === 'rejected') {
    notFound();
  }

  const cowData = cowResult.value;
  const cow = (cowData as any)?.data ?? cowData;

  const milkData = milkResult.status === 'fulfilled' ? milkResult.value : null;
  const milkRecords = Array.isArray(milkData)
    ? milkData
    : (milkData as any)?.data ?? [];

  const healthData = healthResult.status === 'fulfilled' ? healthResult.value : null;
  const healthRecords = Array.isArray(healthData)
    ? healthData
    : (healthData as any)?.data ?? [];

  const breedingData = breedingResult.status === 'fulfilled' ? breedingResult.value : null;
  const breedingRecords = Array.isArray(breedingData)
    ? breedingData
    : (breedingData as any)?.data ?? [];

  return (
    <CowDetailClient
      cowId={id}
      initialCow={cow}
      initialMilk={milkRecords}
      initialHealth={healthRecords}
      initialBreeding={breedingRecords}
    />
  );
}
