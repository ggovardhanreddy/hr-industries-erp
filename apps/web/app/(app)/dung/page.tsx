export const runtime = 'edge';

import { serverApi, getServerUser } from '@/lib/api/server';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { DungView } from '@/components/dung/DungView';

export const metadata: Metadata = { title: 'Dung Management – HR Industries' };

export default async function DungPage() {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');

  let summary: any = null;

  try {
    summary = await serverApi<any>('/api/v1/dung/summary');
  } catch {
    // Allow fallback rendering
  }

  return <DungView initialSummary={summary} />;
}
