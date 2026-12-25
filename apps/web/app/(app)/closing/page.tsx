export const runtime = 'edge';

import { getServerUser } from '@/lib/api/server';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { DailyClosingView } from '@/components/farm/DailyClosingView';

export const metadata: Metadata = { title: 'Daily Farm Closing – HR Farms' };

export default async function ClosingPage() {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');

  return <DailyClosingView />;
}
