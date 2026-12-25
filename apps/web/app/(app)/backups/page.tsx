export const runtime = 'edge';

import { getServerUser } from '@/lib/api/server';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { BackupsView } from '@/components/farm/BackupsView';

export const metadata: Metadata = { title: 'Backups – HR Farms' };

export default async function Page() {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');
  return <BackupsView />;
}
