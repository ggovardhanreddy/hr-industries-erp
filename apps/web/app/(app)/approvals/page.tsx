export const runtime = 'edge';

import { getServerUser } from '@/lib/api/server';
import { ApprovalsView } from '@/components/finance/ApprovalsView';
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

  return <ApprovalsView partner={partner} />;
}
