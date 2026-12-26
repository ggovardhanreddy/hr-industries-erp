export const runtime = 'edge';

import { serverApi, getServerUser } from '@/lib/api/server';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { DungLedgerPanel } from '@/components/dairy/ShedPanels';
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

  return (
    <div className="space-y-4">
      <div className="p-4 md:p-6 pb-0 max-w-7xl mx-auto"><DungLedgerPanel /></div>
      <DungView initialSummary={summary} />
    </div>
  );
}
