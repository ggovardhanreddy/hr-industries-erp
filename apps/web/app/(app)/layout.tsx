import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getServerUser } from '@/lib/api/server';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { AppHeader } from '@/components/layout/AppHeader';
import { QueryProvider } from '@/components/shared/QueryProvider';
import type { Partner, PartnerRole, PartnerStatus } from '@hr-industries/types';

export const runtime = 'edge';

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getServerUser();

  if (!user) {
    // Clear any stale/invalid token so middleware doesn't loop
    const cookieStore = await cookies();
    cookieStore.delete('hrg_session');
    redirect('/auth/login');
  }

  // Build a Partner-compatible object from the API user
  const partner: Partner = {
    id: user!.partner_id ?? user!.id,
    company_id: user!.company_id,
    user_id: user!.id,
    name: user!.full_name ?? user!.email,
    email: user!.email,
    role: (user!.role as PartnerRole) ?? 'partner',
    permissions: (user!.permissions as string[]) ?? [],
    capital_share: 0,
    status: 'active' as PartnerStatus,
    created_at: '',
    updated_at: '',
  };

  return (
    <QueryProvider>
      <div className="flex h-screen bg-gray-50 dark:bg-gray-950 overflow-hidden">
        <AppSidebar partner={partner} />
        <div className="flex flex-col flex-1 overflow-hidden">
          <AppHeader partner={partner} />
          <main className="flex-1 overflow-y-auto">
            {children}
          </main>
        </div>
      </div>
    </QueryProvider>
  );
}
