export const runtime = 'edge';

import { getServerUser } from '@/lib/api/server';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { MilkDashboard } from '@/components/dairy/MilkDashboard';

export const metadata: Metadata = { title: 'Milk Production – HR Farms' };

export default async function MilkPage() {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');

  return <MilkDashboard />;
}
