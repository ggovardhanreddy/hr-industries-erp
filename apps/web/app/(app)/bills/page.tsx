export const runtime = 'edge';

import { getServerUser } from '@/lib/api/server';
import { BillsList } from '@/components/finance/BillsList';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Bills & Invoices' };

export default async function BillsPage() {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');

  return <BillsList companyId={user?.company_id} />;
}
