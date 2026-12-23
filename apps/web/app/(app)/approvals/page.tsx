export const runtime = 'edge';

import { createClient } from '@/lib/supabase/server';
import { ApprovalsView } from '@/components/finance/ApprovalsView';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Approvals' };

export default async function ApprovalsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: partner } = await supabase
    .from('partners')
    .select('*')
    .eq('user_id', user?.id)
    .single();

  return <ApprovalsView partner={partner} />;
}
