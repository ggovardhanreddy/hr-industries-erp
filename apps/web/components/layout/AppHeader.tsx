'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, Search, Moon, Sun, ChevronDown, X, CheckCheck } from 'lucide-react';
import type { Partner } from '@hr-industries/types';
import { cn } from '@/lib/utils';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://hrgroups-api.govardhan-reddy-g-94.workers.dev';

function getToken() {
  if (typeof document === 'undefined') return null;
  return document.cookie.match(/hrg_session=([^;]+)/)?.[1] ?? null;
}

async function apiCall<T>(path: string, options?: RequestInit): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) throw new Error((data as any).error || 'API error');
  return data as T;
}

function formatRelTime(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

const notifTypeIcon: Record<string, string> = {
  critical_observation: '\ud83d\udea8',
  dose_missed: '\ud83d\udc8a',
  dose_due: '\u23f0',
  health_alert: '\u2764\ufe0f',
  default: '\ud83d\udd14',
};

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
  const qc = useQueryClient();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isDark, setIsDark] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (searchOpen && searchRef.current) searchRef.current.focus();
  }, [searchOpen]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
    }
    if (notifOpen) document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [notifOpen]);

  const { data: unreadData } = useQuery({
    queryKey: ['notifications-unread-count'],
    queryFn: () => apiCall<any>('/api/v1/notifications/unread-count'),
    refetchInterval: 60000,
  });

  const { data: notifData } = useQuery({
    queryKey: ['notifications-recent'],
    queryFn: () => apiCall<any>('/api/v1/notifications?limit=20'),
    enabled: notifOpen,
    refetchInterval: notifOpen ? 30000 : false,
  });

  const markAllMutation = useMutation({
    mutationFn: () => apiCall('/api/v1/notifications/mark-all-read', { method: 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications-unread-count'] });
      qc.invalidateQueries({ queryKey: ['notifications-recent'] });
    },
  });

  const unreadCount: number = unreadData?.count ?? unreadData?.unread_count ?? 0;
  const notifications: any[] = notifData?.data ?? notifData ?? [];

  const toggleDark = () => {
    setIsDark(!isDark);
    document.documentElement.classList.toggle('dark');
  };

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
              <span className="font-semibold text-gray-900 dark:text-white truncate">{crumb.label}</span>
            ) : (
              <a href={crumb.href} className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors truncate">{crumb.label}</a>
            )}
          </span>
        ))}
      </nav>

      {/* Industry switcher */}
      <div className="hidden md:flex items-center gap-1.5">
        {industryBadges.map((badge) => (
          <button key={badge.href} onClick={() => router.push(badge.href)}
            className={cn('px-2.5 py-1 rounded-md text-xs font-medium transition-colors', badge.color, pathname.startsWith(badge.href) && 'ring-2 ring-current ring-offset-1')}>
            {badge.label}
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative">
        {searchOpen ? (
          <div className="flex items-center">
            <input ref={searchRef} value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
              onKeyDown={e => e.key === 'Escape' && setSearchOpen(false)}
              placeholder="Search cows, batches, machines, bills..."
              className="w-72 pl-9 pr-4 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-navy-500" />
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          </div>
        ) : (
          <button onClick={() => setSearchOpen(true)} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors">
            <Search className="w-4.5 h-4.5" />
          </button>
        )}
      </div>

      {/* Dark mode */}
      <button onClick={toggleDark} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors">
        {isDark ? <Sun className="w-4.5 h-4.5" /> : <Moon className="w-4.5 h-4.5" />}
      </button>

      {/* Notifications bell */}
      <div ref={notifRef} className="relative">
        <button onClick={() => setNotifOpen(v => !v)} className="relative p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors">
          <Bell className="w-4.5 h-4.5" />
          {unreadCount > 0 && (
            <span className="absolute top-1 right-1 min-w-4 h-4 px-0.5 flex items-center justify-center rounded-full bg-red-500 text-white text-[10px] font-bold">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>

        {notifOpen && (
          <div className="absolute right-0 top-full mt-1 w-80 bg-white dark:bg-gray-900 rounded-xl shadow-xl border border-gray-100 dark:border-gray-800 z-50">
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-gray-800">
              <span className="text-sm font-semibold text-gray-900 dark:text-white">Notifications</span>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button onClick={() => markAllMutation.mutate()} disabled={markAllMutation.isPending}
                    className="text-xs text-gray-400 hover:text-[#176B4A] flex items-center gap-1">
                    <CheckCheck className="w-3 h-3" /> Mark all read
                  </button>
                )}
                <button onClick={() => setNotifOpen(false)} className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800">
                  <X className="w-3.5 h-3.5 text-gray-400" />
                </button>
              </div>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-gray-50 dark:divide-gray-800">
              {notifications.length === 0 ? (
                <div className="p-6 text-center text-sm text-gray-400">No notifications yet</div>
              ) : (
                notifications.map((n: any, i) => (
                  <div key={n.id ?? i} className={cn('px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-800/50 cursor-default', !n.read_at && 'bg-blue-50/40 dark:bg-blue-900/10')}>
                    <div className="flex items-start gap-2.5">
                      <span className="text-base mt-0.5 shrink-0">{notifTypeIcon[n.type ?? ''] ?? notifTypeIcon.default}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-gray-900 dark:text-white leading-snug">{n.message ?? n.title ?? '—'}</p>
                        <p className="text-xs text-gray-400 mt-0.5">{n.created_at ? formatRelTime(n.created_at) : ''}</p>
                      </div>
                      {!n.read_at && <span className="w-2 h-2 rounded-full bg-blue-500 mt-1.5 shrink-0" />}
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="px-4 py-2.5 border-t border-gray-100 dark:border-gray-800">
              <button onClick={() => { router.push('/notifications'); setNotifOpen(false); }} className="text-xs text-gray-400 hover:text-[#142B45] dark:hover:text-blue-400 w-full text-center">
                View all notifications
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Partner avatar */}
      {partner && (
        <button className="flex items-center gap-2 pl-2 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg py-1.5 pr-2 transition-colors">
          <div className="w-7 h-7 rounded-full bg-brand-navy-900 flex items-center justify-center">
            <span className="text-xs font-bold text-white">
              {partner.name.split(' ').map((n: string) => n[0]).join('').slice(0, 2)}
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
