export const runtime = 'edge';

import { getServerUser } from '@/lib/api/server';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { PaperDashboard } from '@/components/paper/PaperDashboard';

export const metadata: Metadata = { title: 'Paper Industry – HR Industries' };

export default async function PaperPage() {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');

  return <PaperDashboard />;
}
