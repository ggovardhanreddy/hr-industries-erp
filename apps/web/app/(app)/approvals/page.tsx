export const runtime = 'edge';

import { getServerUser } from '@/lib/api/server';
import { ApprovalsView } from '@/components/finance/ApprovalsView';
import { ApprovalItemsView } from '@/components/finance/ApprovalItemsView';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import type { Partner, PartnerRole, PartnerStatus } from '@hr-industries/types';

export const metadata: Metadata = { title: 'Approvals' };

export default async function ApprovalsPage() {
  const user = await getServerUser();
  if (!user) redirect('/auth/login');

  const partner: Partner = {
    id: user.partner_id ?? user.id,
    company_id: user.company_id,
    user_id: user.id,
    name: user.full_name ?? user.email,
    email: user.email,
    role: (user.role as PartnerRole) ?? 'partner',
    permissions: (user.permissions as string[]) ?? [],
    capital_share: 0,
    status: 'active' as PartnerStatus,
    created_at: '',
    updated_at: '',
  };

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-8">
      <section>
        <h1 className="text-2xl font-bold text-gray-900 mb-4">Approvals</h1>
        <ApprovalItemsView />
      </section>
      <section>
        <h2 className="text-lg font-semibold text-gray-900 mb-2">Payment approvals (partner voting)</h2>
        <ApprovalsView partner={partner} />
      </section>
    </div>
  );
}
