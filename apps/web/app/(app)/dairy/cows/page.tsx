export const runtime = 'edge';

import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { getServerUser, serverApi } from '@/lib/api/server';
import { CowsListClient } from '@/components/dairy/CowsListClient';

export const metadata: Metadata = { title: 'Cow Register – HR Farms' };

export default async function CowsPage() {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');

  let initialCows: any[] = [];
  try {
    const data = await serverApi<any>('/api/v1/dairy/cows');
    initialCows = Array.isArray(data) ? data : (data as any)?.data ?? [];
  } catch {}

  return <CowsListClient initialCows={initialCows} />;
}
