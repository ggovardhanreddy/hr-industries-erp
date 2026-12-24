export const runtime = 'edge';

import { getServerUser } from '@/lib/api/server';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { SettingsView } from '@/components/settings/SettingsView';

export const metadata: Metadata = { title: 'Settings – HR Industries' };

export default async function SettingsPage() {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');

  return <SettingsView />;
}
