export const runtime = 'edge';

import { getServerUser } from '@/lib/api/server';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { BankView } from '@/components/finance/BankView';

export const metadata: Metadata = { title: 'Bank & Cash – HR Industries' };

export default async function BankPage() {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');

  return <BankView />;
}
