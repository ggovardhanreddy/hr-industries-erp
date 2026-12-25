export const runtime = 'edge';

import { getServerUser } from '@/lib/api/server';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { MilkSalesView } from '@/components/farm/MilkSalesView';

export const metadata: Metadata = { title: 'Milk Sales – HR Farms' };

export default async function Page() {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');
  return <MilkSalesView />;
}
