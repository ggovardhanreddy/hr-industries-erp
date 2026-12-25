export const runtime = 'edge';

import { getServerUser } from '@/lib/api/server';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { GlobalSearchView } from '@/components/farm/GlobalSearchView';

export const metadata: Metadata = { title: 'Search – HR Farms' };

export default async function Page() {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');
  return <GlobalSearchView />;
}
