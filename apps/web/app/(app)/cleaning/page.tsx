export const runtime = 'edge';

import { serverApi, getServerUser } from '@/lib/api/server';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { CleaningView } from '@/components/cleaning/CleaningView';

export const metadata: Metadata = { title: 'Cleaning Module – HR Industries' };

export default async function CleaningPage() {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');

  let todaySummary: any = null;

  try {
    todaySummary = await serverApi<any>('/api/v1/cleaning/logs/today');
  } catch {
    // Allow fallback rendering
  }

  return <CleaningView initialTodaySummary={todaySummary} />;
}
