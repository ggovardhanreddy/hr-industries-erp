export const runtime = 'edge';

import { getServerUser } from '@/lib/api/server';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { PartnersView } from '@/components/partners/PartnersView';

export const metadata: Metadata = { title: 'Partners – HR Industries' };

export default async function PartnersPage() {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');

  return <PartnersView />;
}
