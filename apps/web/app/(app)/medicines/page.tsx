export const runtime = 'edge';

import { serverApi } from '@/lib/api/server';
import { redirect } from 'next/navigation';
import { getServerUser } from '@/lib/api/server';
import type { Metadata } from 'next';
import { MedicinesView } from '@/components/medicines/MedicinesView';

export const metadata: Metadata = { title: 'Medicine Inventory – HR Industries' };

export default async function MedicinesPage() {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');

  let summary: any = null;
  let items: any[] = [];

  try {
    [summary, items] = await Promise.all([
      serverApi<any>('/api/v1/medicines/summary'),
      serverApi<any>('/api/v1/medicines/items'),
    ]);
  } catch {
    // Allow fallback rendering
  }

  const itemsArr = Array.isArray(items) ? items : (items as any)?.data ?? [];

  return <MedicinesView initialSummary={summary} initialItems={itemsArr} />;
}
