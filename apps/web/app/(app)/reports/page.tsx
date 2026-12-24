export const runtime = 'edge';

import { getServerUser } from '@/lib/api/server';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { ReportsView } from '@/components/reports/ReportsView';

export const metadata: Metadata = { title: 'Reports – HR Industries' };

export default async function ReportsPage() {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');

  return <ReportsView />;
}
