export const runtime = 'edge';

import { serverApi } from '@/lib/api/server';
import { ObservationsListClient } from '@/components/health/ObservationsListClient';

async function getObservations() {
  try {
    const data = await serverApi<any>('/api/v1/health/observations?limit=100');
    return Array.isArray(data) ? data : data?.data ?? [];
  } catch {
    return [];
  }
}

export default async function ObservationsPage() {
  const initialObservations = await getObservations();

  return (
    <ObservationsListClient initialObservations={initialObservations} />
  );
}
