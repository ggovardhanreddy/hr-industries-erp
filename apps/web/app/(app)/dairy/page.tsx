export const runtime = 'edge';

import { createClient } from '@/lib/supabase/server';
import Link from 'next/link';
import type { Metadata } from 'next';
import { DairyDashboard } from '@/components/dairy/DairyDashboard';

export const metadata: Metadata = { title: 'Dairy – HR Farms' };

export default async function DairyPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: partner } = await supabase
    .from('partners')
    .select('company_id')
    .eq('user_id', user?.id)
    .single();

  return <DairyDashboard companyId={partner?.company_id} />;
}
