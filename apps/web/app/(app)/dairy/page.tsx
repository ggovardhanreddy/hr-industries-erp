export const runtime = 'edge';

import { getServerUser } from '@/lib/api/server';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { DairyDashboard } from '@/components/dairy/DairyDashboard';

export const metadata: Metadata = { title: 'Dairy – HR Farms' };

export default async function DairyPage() {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');

  return <DairyDashboard companyId={user?.company_id} />;
}
