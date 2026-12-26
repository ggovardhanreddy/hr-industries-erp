export const runtime = 'edge';

import { getServerUser } from '@/lib/api/server';
import { BillingOverview } from '@/components/finance/BillingOverview';
import { BillsList } from '@/components/finance/BillsList';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Bills & Invoices' };

export default async function BillsPage() {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Bills &amp; Invoices</h1>
      <BillingOverview />
      <BillsList companyId={user?.company_id} />
    </div>
  );
}
