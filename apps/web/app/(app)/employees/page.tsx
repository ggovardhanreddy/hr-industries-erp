export const runtime = 'edge';

import { getServerUser } from '@/lib/api/server';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { EmployeesView } from '@/components/employees/EmployeesView';

export const metadata: Metadata = { title: 'Employees – HR Industries' };

export default async function EmployeesPage() {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');
  return <EmployeesView />;
}
