export const runtime = 'edge';

import { getServerUser } from '@/lib/api/server';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { PaymentsView } from '@/components/finance/PaymentsView';

export const metadata: Metadata = { title: 'Payments – HR Industries' };

export default async function PaymentsPage() {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');

  return <PaymentsView />;
}
