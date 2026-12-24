export const runtime = 'edge';

import { getServerUser } from '@/lib/api/server';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { InvoicesView } from '@/components/finance/InvoicesView';

export const metadata: Metadata = { title: 'Invoices – HR Industries' };

export default async function InvoicesPage() {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');

  return <InvoicesView />;
}
