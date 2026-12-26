export const runtime = 'edge';

import { getServerUser } from '@/lib/api/server';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { MilkByShedPanel } from '@/components/dairy/ShedPanels';
import { MilkSalesView } from '@/components/farm/MilkSalesView';

export const metadata: Metadata = { title: 'Milk Sales – HR Farms' };

export default async function Page() {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');
  return (
    <div className="space-y-4">
      <div className="p-4 md:p-6 pb-0 max-w-7xl mx-auto"><MilkByShedPanel /></div>
      <MilkSalesView />
    </div>
  );
}
