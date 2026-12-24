import { redirect } from 'next/navigation';
import { getServerUser } from '@/lib/api/server';
import { IS_DEMO } from '@/lib/demo';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { AppHeader } from '@/components/layout/AppHeader';
import { QueryProvider } from '@/components/shared/QueryProvider';
import { DemoBanner } from '@/components/shared/DemoBanner';
import type { Partner, PartnerRole, PartnerStatus } from '@hr-industries/types';

export const runtime = 'edge';

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getServerUser();

  if (!user) {
    if (IS_DEMO) {
      // Should never happen in demo mode — getServerUser() always returns DEMO_USER
      // but guard just in case
    } else {
      redirect('/api/clear-session');
    }
  }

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
      {/* Outer shell takes exactly 100vh; banner shrinks space for the app grid */}
      <div className="flex flex-col h-screen overflow-hidden">
        {/* Demo banner sits above everything — only rendered when NEXT_PUBLIC_DEMO_MODE=true */}
        {IS_DEMO && <DemoBanner />}
        <div className="flex flex-1 min-h-0 bg-gray-50 dark:bg-gray-950 overflow-hidden">
          <AppSidebar partner={partner} />
          <div className="flex flex-col flex-1 overflow-hidden">
            <AppHeader partner={partner} />
            <main className="flex-1 overflow-y-auto">
              {children}
            </main>
          </div>
        </div>
      </div>
    </QueryProvider>
  );
}
