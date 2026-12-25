export const runtime = 'edge';

import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { getServerUser, serverApi } from '@/lib/api/server';
import { CalvesListClient } from '@/components/dairy/CalvesListClient';

export const metadata: Metadata = { title: 'Calves – HR Farms' };

export default async function CalvesPage() {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');

  let initialCalves: any[] = [];
  try {
    const data = await serverApi<any>('/api/v1/dairy/calves');
    initialCalves = Array.isArray(data) ? data : (data as any)?.data ?? [];
  } catch {
    // Will show error client-side
  }

  return <CalvesListClient initialCalves={initialCalves} />;
}
