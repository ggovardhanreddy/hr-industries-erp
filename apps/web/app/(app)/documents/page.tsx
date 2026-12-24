export const runtime = 'edge';

import { getServerUser } from '@/lib/api/server';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { DocumentsView } from '@/components/documents/DocumentsView';

export const metadata: Metadata = { title: 'Documents – HR Industries' };

export default async function DocumentsPage() {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');

  return <DocumentsView />;
}
