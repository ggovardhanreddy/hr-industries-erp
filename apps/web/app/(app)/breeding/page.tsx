export const runtime = 'edge';

import { getServerUser } from '@/lib/api/server';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { BreedingView } from '@/components/farm/BreedingView';

export const metadata: Metadata = { title: 'Breeding – HR Farms' };

export default async function Page() {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');
  return <BreedingView />;
}
