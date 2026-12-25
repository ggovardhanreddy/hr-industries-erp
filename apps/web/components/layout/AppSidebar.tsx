'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import {
  LayoutDashboard,
  Milk,
  Bird,
  Factory,
  DollarSign,
  FileText,
  Landmark,
  CreditCard,
  Users,
  UserCog,
  CheckSquare,
  Package,
  Activity,
  ClipboardList,
  BarChart3,
  FolderOpen,
  Bell,
  Settings,
  ChevronLeft,
  ChevronRight,
  LogOut,
  HeartPulse,
  Pill,
  Wheat,
  Sparkles,
  Recycle,
  Search,
  ShoppingCart,
  Droplets,
  Baby,
  CalendarCheck,
  DatabaseBackup,
} from 'lucide-react';
import type { Partner } from '@hr-industries/types';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  badge?: number;
  industry?: 'dairy' | 'poultry' | 'paper' | 'dairy-ops';
}

const navItems: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Dairy – HR Farms', href: '/dairy', icon: Milk, industry: 'dairy' },
  { label: 'Medicines', href: '/medicines', icon: Pill, industry: 'dairy-ops' },
  { label: 'Feed', href: '/feed', icon: Wheat, industry: 'dairy-ops' },
  { label: 'Cleaning', href: '/cleaning', icon: Sparkles, industry: 'dairy-ops' },
  { label: 'Dung', href: '/dung', icon: Recycle, industry: 'dairy-ops' },
  { label: 'Milk Sales', href: '/milk-sales', icon: Milk, industry: 'dairy-ops' },
  { label: 'Breeding', href: '/breeding', icon: Baby, industry: 'dairy-ops' },
  { label: 'Water & Facilities', href: '/facilities', icon: Droplets, industry: 'dairy-ops' },
  { label: 'Purchasing', href: '/purchasing', icon: ShoppingCart, industry: 'dairy-ops' },
  { label: 'Daily Closing', href: '/closing', icon: CalendarCheck, industry: 'dairy-ops' },
  { label: 'Health Centre', href: '/health', icon: HeartPulse, industry: 'dairy' },
  { label: 'Poultry', href: '/poultry', icon: Bird, industry: 'poultry' },
  { label: 'Paper Industry', href: '/paper', icon: Factory, industry: 'paper' },
  { label: 'Finance', href: '/finance', icon: DollarSign },
  { label: 'Bills & Invoices', href: '/bills', icon: FileText },
  { label: 'Bank & Cash', href: '/bank', icon: Landmark },
  { label: 'Payments', href: '/payments', icon: CreditCard },
  { label: 'Partners', href: '/partners', icon: Users },
  { label: 'Employees', href: '/employees', icon: UserCog },
  { label: 'Approvals', href: '/approvals', icon: CheckSquare },
  { label: 'Inventory', href: '/inventory', icon: Package },
  { label: 'Activities', href: '/activities', icon: Activity },
  { label: 'Pending Works', href: '/tasks', icon: ClipboardList },
  { label: 'Reports', href: '/reports', icon: BarChart3 },
  { label: 'Documents', href: '/documents', icon: FolderOpen },
  { label: 'Search', href: '/search', icon: Search },
  { label: 'Notifications', href: '/notifications', icon: Bell },
  { label: 'Backups', href: '/backups', icon: DatabaseBackup },
  { label: 'Settings', href: '/settings', icon: Settings },
];

const industryColors: Record<string, string> = {
  dairy: 'text-amber-400',
  poultry: 'text-purple-400',
  paper: 'text-emerald-400',
  'dairy-ops': 'text-teal-400',
};

interface AppSidebarProps {
  partner: Partner | null;
}

export function AppSidebar({ partner }: AppSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);

  const handleLogout = async () => {
    // Call API logout endpoint to invalidate server session, then clear local cookie
    try {
      await fetch(
        `${process.env.NEXT_PUBLIC_API_URL ?? 'https://hrgroups-api.govardhan-reddy-g-94.workers.dev'}/api/v1/auth/logout`,
        { method: 'POST', credentials: 'include' },
      );
    } catch {
      // Best-effort — clear cookie regardless
    }
    document.cookie = 'hrg_session=; path=/; max-age=0; SameSite=Lax';
    router.push('/auth/login');
  };

  return (
    <aside
      className={cn(
        'flex flex-col bg-sidebar text-sidebar-foreground transition-all duration-300 ease-in-out shrink-0',
        collapsed ? 'w-16' : 'w-64'
      )}
    >
      {/* Logo */}
      <div className="flex items-center justify-between p-4 border-b border-sidebar-border">
        {!collapsed && (
          <div className="flex items-center gap-2.5">
            <Image
              src="/logo.jpg"
              alt="HR Industries"
              width={36}
              height={36}
              className="rounded-lg object-contain bg-white"
            />
            <div>
              <p className="font-bold text-sm leading-tight">HR Industries</p>
              <p className="text-xs text-sidebar-foreground/60 leading-tight">Group of Companies</p>
            </div>
          </div>
        )}
        {collapsed && (
          <div className="mx-auto">
            <Image
              src="/logo.jpg"
              alt="HR"
              width={32}
              height={32}
              className="rounded-lg object-contain bg-white"
            />
          </div>
        )}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className={cn(
            'p-1.5 rounded-md hover:bg-sidebar-accent text-sidebar-foreground/60 hover:text-sidebar-foreground transition-colors',
            collapsed && 'hidden'
          )}
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>

      {/* Collapsed toggle */}
      {collapsed && (
        <button
          onClick={() => setCollapsed(false)}
          className="mx-auto mt-2 p-1.5 rounded-md hover:bg-sidebar-accent text-sidebar-foreground/60 hover:text-sidebar-foreground transition-colors"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      )}

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5 scrollbar-thin">
        {navItems.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors group',
                isActive
                  ? 'bg-sidebar-accent text-sidebar-foreground font-medium'
                  : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground',
                collapsed && 'justify-center px-2'
              )}
              title={collapsed ? item.label : undefined}
            >
              <Icon
                className={cn(
                  'w-4.5 h-4.5 shrink-0',
                  isActive
                    ? item.industry
                      ? industryColors[item.industry]
                      : 'text-sidebar-primary'
                    : item.industry
                    ? industryColors[item.industry] + '/70'
                    : 'text-sidebar-foreground/60 group-hover:text-sidebar-foreground/80'
                )}
              />
              {!collapsed && (
                <span className="truncate">{item.label}</span>
              )}
              {!collapsed && item.badge && item.badge > 0 && (
                <span className="ml-auto flex items-center justify-center min-w-5 h-5 px-1 rounded-full bg-red-500 text-white text-xs font-bold">
                  {item.badge > 99 ? '99+' : item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Partner profile */}
      <div className="p-3 border-t border-sidebar-border">
        {partner && !collapsed ? (
          <div className="flex items-center gap-2.5 mb-2">
            <div className="w-8 h-8 rounded-full bg-sidebar-primary/30 flex items-center justify-center shrink-0">
              <span className="text-xs font-bold text-sidebar-primary">
                {partner.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-sidebar-foreground truncate">
                {partner.name}
              </p>
              <p className="text-xs text-sidebar-foreground/60 capitalize truncate">
                {partner.role}
              </p>
            </div>
          </div>
        ) : null}
        <button
          onClick={handleLogout}
          className={cn(
            'flex items-center gap-2.5 w-full px-3 py-2 rounded-lg text-sm text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground transition-colors',
            collapsed && 'justify-center'
          )}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Sign out</span>}
        </button>
      </div>
    </aside>
  );
}
