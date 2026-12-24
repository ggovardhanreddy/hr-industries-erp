export const runtime = 'edge';

import { getServerUser } from '@/lib/api/server';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { InventoryView } from '@/components/inventory/InventoryView';

export const metadata: Metadata = { title: 'Inventory – HR Industries' };

export default async function InventoryPage() {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');

  return <InventoryView />;
}
