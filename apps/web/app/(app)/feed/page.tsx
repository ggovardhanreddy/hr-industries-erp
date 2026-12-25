export const runtime = 'edge';

import { serverApi, getServerUser } from '@/lib/api/server';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { FeedView } from '@/components/feed/FeedView';

export const metadata: Metadata = { title: 'Feed Management – HR Industries' };

export default async function FeedPage() {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');

  let summary: any = null;
  let items: any[] = [];

  try {
    [summary, items] = await Promise.all([
      serverApi<any>('/api/v1/feed/summary'),
      serverApi<any>('/api/v1/feed/items'),
    ]);
  } catch {
    // Allow fallback rendering
  }

  const itemsArr = Array.isArray(items) ? items : (items as any)?.data ?? [];

  return <FeedView initialSummary={summary} initialItems={itemsArr} />;
}
