export const runtime = 'edge';

import { getServerUser } from '@/lib/api/server';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { NotificationsView } from '@/components/notifications/NotificationsView';

export const metadata: Metadata = { title: 'Notifications – HR Industries' };

export default async function NotificationsPage() {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');

  return <NotificationsView />;
}
