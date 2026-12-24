export const runtime = 'edge';

import { getServerUser } from '@/lib/api/server';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { PoultryDashboard } from '@/components/poultry/PoultryDashboard';

export const metadata: Metadata = { title: 'Poultry – HR Industries' };

export default async function PoultryPage() {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');

  return <PoultryDashboard />;
}
