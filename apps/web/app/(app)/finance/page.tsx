export const runtime = 'edge';

import { getServerUser } from '@/lib/api/server';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { TransactionsView } from '@/components/finance/TransactionsView';

export const metadata: Metadata = { title: 'Finance – HR Industries' };

export default async function FinancePage() {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');

  return <TransactionsView />;
}
