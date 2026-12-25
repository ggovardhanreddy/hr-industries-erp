'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, Search, Moon, Sun, ChevronDown, X, CheckCheck } from 'lucide-react';
import type { Partner } from '@hr-industries/types';
import { cn } from '@/lib/utils';
// Header has no Supabase dependency — logout is handled in AppSidebar

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://hrgroups-api.govardhan-reddy-g-94.workers.dev';

function getToken() {
  if (typeof document === 'undefined') return null;
  return document.cookie.match(/hrg_session=([^;]+)/)?.[1] ?? null;
}

async function apiCall<T>(path: string, options?: RequestInit): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) throw new Error((data as any).error || 'API error');
  return data as T;
}

function formatRelTime(dateStr: string): string {
  const d = new Date(dateStr);
  const now = new Date();
  const diff = Math.floor((now.getTime() - d.getTime()) / 1000);
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

const notifTypeIcon: Record<string, string> = {
  health_alert: '🚨',
  medicine_due: '💊',
  missed_dose: '⚠️',
  low_stock: '📦',
  system: '🔔',
  default: '📣',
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

  // Live unread count — poll every 60s
  const { data: unreadData } = useQuery({
    queryKey: ['notifications-unread-count'],
    queryFn: () => apiCall<any>('/api/v1/notifications/unread-count'),
    refetchInterval: 60000,
  });
  const unreadCount: number = unreadData?.count ?? unreadData?.unread_count ?? 0;

  // Notification list (fetched when panel opens)
  const { data: notificationsData } = useQuery({
    queryKey: ['notifications-panel'],
    queryFn: () => apiCall<any>('/api/v1/notifications?limit=20').then(d => Array.isArray(d) ? d : (d as any)?.data ?? []),
    enabled: notifOpen,
    refetchInterval: notifOpen ? 30000 : false,
  });
  const notifications: any[] = notificationsData ?? [];

  const markReadMutation = useMutation({
    mutationFn: (id: string) => apiCall(`/api/v1/notifications/${id}/read`, { method: 'PATCH' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications-unread-count'] });
      qc.invalidateQueries({ queryKey: ['notifications-panel'] });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => apiCall('/api/v1/notifications/read-all', { method: 'PATCH' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications-unread-count'] });
      qc.invalidateQueries({ queryKey: ['notifications-panel'] });
    },
  });

  // Close notif panel on outside click
  useEffect(() => {
    if (!notifOpen) return;
    function handleClick(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [notifOpen]);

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
      <div className="relative" ref={notifRef}>
        <button
          onClick={() => setNotifOpen(o => !o)}
          className="relative p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
        >
          <Bell className="w-4.5 h-4.5" />
          {unreadCount > 0 && (
            <span className="absolute top-1 right-1 min-w-4 h-4 px-0.5 flex items-center justify-center rounded-full bg-red-500 text-white text-[10px] font-bold leading-none">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>

        {/* Notification panel */}
        {notifOpen && (
          <div className="absolute right-0 top-full mt-2 w-80 bg-white dark:bg-gray-900 rounded-xl shadow-xl border border-gray-100 dark:border-gray-800 z-50 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-gray-800">
              <span className="text-sm font-semibold text-gray-900 dark:text-white">
                Notifications {unreadCount > 0 && <span className="ml-1 text-xs text-red-600">({unreadCount} unread)</span>}
              </span>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    onClick={() => markAllReadMutation.mutate()}
                    disabled={markAllReadMutation.isPending}
                    className="text-xs text-[#176B4A] hover:underline flex items-center gap-1"
                  >
                    <CheckCheck className="w-3 h-3" />
                    Mark all read
                  </button>
                )}
                <button onClick={() => setNotifOpen(false)} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded">
                  <X className="w-3.5 h-3.5 text-gray-400" />
                </button>
              </div>
            </div>

            <div className="max-h-96 overflow-y-auto">
              {notifications.length === 0 ? (
                <div className="p-8 text-center">
                  <Bell className="w-8 h-8 text-gray-200 mx-auto mb-2" />
                  <p className="text-sm text-gray-400">No notifications</p>
                </div>
              ) : (
                notifications.map((notif: any) => {
                  const icon = notifTypeIcon[notif.type] ?? notifTypeIcon.default;
                  const priorityClass =
                    notif.priority === 'urgent' ? 'text-red-600' :
                    notif.priority === 'high' ? 'text-orange-600' : 'text-gray-500';
                  return (
                    <div
                      key={notif.id}
                      className={cn(
                        'flex gap-3 px-4 py-3 border-b border-gray-50 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50 cursor-pointer transition-colors',
                        !notif.read && 'bg-blue-50/50 dark:bg-blue-900/10'
                      )}
                      onClick={() => {
                        if (!notif.read) markReadMutation.mutate(notif.id);
                      }}
                    >
                      <span className="text-xl flex-shrink-0 leading-none mt-0.5">{icon}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-gray-900 dark:text-white truncate">{notif.title}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 line-clamp-2">{notif.body}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-xs text-gray-400">{formatRelTime(notif.created_at)}</span>
                          {notif.priority && notif.priority !== 'normal' && (
                            <span className={cn('text-xs font-medium capitalize', priorityClass)}>{notif.priority}</span>
                          )}
                        </div>
                      </div>
                      {!notif.read && (
                        <div className="w-2 h-2 rounded-full bg-blue-500 flex-shrink-0 mt-1.5" />
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="p-3 border-t border-gray-100 dark:border-gray-800">
              <button
                onClick={() => { setNotifOpen(false); router.push('/notifications'); }}
                className="w-full text-center text-xs text-[#176B4A] hover:underline"
              >
                View all notifications →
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
