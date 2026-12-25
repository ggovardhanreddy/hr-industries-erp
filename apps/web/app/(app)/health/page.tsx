export const runtime = 'edge';

import { serverApi } from '@/lib/api/server';
import { HealthCommandCentre } from '@/components/health/HealthCommandCentre';

async function getHealthDashboard() {
  try {
    const data = await serverApi<any>('/api/v1/health/dashboard');
    return data?.data ?? data ?? null;
  } catch {
    return null;
  }
}

export default async function HealthPage() {
  const initialData = await getHealthDashboard();
  return <HealthCommandCentre initialData={initialData} />;
}
