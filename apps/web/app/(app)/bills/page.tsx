export const runtime = 'edge';

import { createClient } from '@/lib/supabase/server';
import { BillsList } from '@/components/finance/BillsList';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Bills & Invoices' };

export default async function BillsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: partner } = await supabase
    .from('partners')
    .select('company_id')
    .eq('user_id', user?.id)
    .single();

  return <BillsList companyId={partner?.company_id} />;
}
