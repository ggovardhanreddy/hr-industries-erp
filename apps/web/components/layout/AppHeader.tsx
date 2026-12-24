'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Bell, Search, Moon, Sun, ChevronDown } from 'lucide-react';
import type { Partner } from '@hr-industries/types';
import { cn } from '@/lib/utils';
// Header has no Supabase dependency — logout is handled in AppSidebar

const industryBadges = [
  { label: 'Dairy', href: '/dairy', color: 'bg-amber-100 text-amber-800 hover:bg-amber-200' },
  { label: 'Poultry', href: '/poultry', color: 'bg-purple-100 text-purple-800 hover:bg-purple-200' },
  { label: 'Paper', href: '/paper', color: 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200' },
];

interface AppHeaderProps {
  partner: Partner | null;
}

export function AppHeader({ partner }: AppHeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isDark, setIsDark] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchOpen && searchRef.current) {
      searchRef.current.focus();
    }
  }, [searchOpen]);

  const toggleDark = () => {
    setIsDark(!isDark);
    document.documentElement.classList.toggle('dark');
  };

  // Build breadcrumb from pathname
  const breadcrumbs = pathname
    .split('/')
    .filter(Boolean)
    .map((segment, i, arr) => ({
      label: segment.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
      href: '/' + arr.slice(0, i + 1).join('/'),
    }));

  return (
    <header className="sticky top-0 z-30 flex items-center gap-3 h-14 px-4 bg-white dark:bg-gray-900 border-b border-gray-100 dark:border-gray-800">
      {/* Breadcrumbs */}
      <nav className="flex items-center gap-1 text-sm flex-1 min-w-0">
        {breadcrumbs.map((crumb, i) => (
          <span key={crumb.href} className="flex items-center gap-1 min-w-0">
            {i > 0 && <span className="text-gray-300 dark:text-gray-600">/</span>}
            {i === breadcrumbs.length - 1 ? (
              <span className="font-semibold text-gray-900 dark:text-white truncate">
                {crumb.label}
              </span>
            ) : (
              <a
                href={crumb.href}
                className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors truncate"
              >
                {crumb.label}
              </a>
            )}
          </span>
        ))}
      </nav>

      {/* Industry switcher */}
      <div className="hidden md:flex items-center gap-1.5">
        {industryBadges.map((badge) => (
          <button
            key={badge.href}
            onClick={() => router.push(badge.href)}
            className={cn(
              'px-2.5 py-1 rounded-md text-xs font-medium transition-colors',
              badge.color,
              pathname.startsWith(badge.href) && 'ring-2 ring-current ring-offset-1'
            )}
          >
            {badge.label}
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative">
        {searchOpen ? (
          <div className="flex items-center">
            <input
              ref={searchRef}
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onKeyDown={e => e.key === 'Escape' && setSearchOpen(false)}
              placeholder="Search cows, batches, machines, bills..."
              className="w-72 pl-9 pr-4 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-navy-500"
            />
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          </div>
        ) : (
          <button
            onClick={() => setSearchOpen(true)}
            className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
          >
            <Search className="w-4.5 h-4.5" />
          </button>
        )}
      </div>

      {/* Dark mode */}
      <button
        onClick={toggleDark}
        className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
      >
        {isDark ? <Sun className="w-4.5 h-4.5" /> : <Moon className="w-4.5 h-4.5" />}
      </button>

      {/* Notifications */}
      <button
        onClick={() => router.push('/notifications')}
        className="relative p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
      >
        <Bell className="w-4.5 h-4.5" />
        <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full" />
      </button>

      {/* Partner avatar */}
      {partner && (
        <button className="flex items-center gap-2 pl-2 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg py-1.5 pr-2 transition-colors">
          <div className="w-7 h-7 rounded-full bg-brand-navy-900 flex items-center justify-center">
            <span className="text-xs font-bold text-white">
              {partner.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
            </span>
          </div>
          <span className="hidden md:block text-sm font-medium text-gray-700 dark:text-gray-300 max-w-24 truncate">
            {partner.name.split(' ')[0]}
          </span>
          <ChevronDown className="w-3.5 h-3.5 text-gray-400 hidden md:block" />
        </button>
      )}
    </header>
  );
}
