export const runtime = 'edge';

import { getServerUser } from '@/lib/api/server';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { TasksView } from '@/components/tasks/TasksView';

export const metadata: Metadata = { title: 'Pending Works – HR Industries' };

export default async function TasksPage() {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');

  return <TasksView />;
}
