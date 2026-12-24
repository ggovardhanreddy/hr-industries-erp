export const runtime = 'edge';

import { serverApi } from '@/lib/api/server';
import { getServerUser } from '@/lib/api/server';
import { redirect } from 'next/navigation';
import { IS_DEMO } from '@/lib/demo';
import {
  Milk, Bird, Factory, DollarSign, CheckSquare,
  ClipboardList, Activity, Clock,
} from 'lucide-react';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Activities' };

interface ActivityItem {
  id: string;
  module: string;
  action: string;
  description: string;
  entity_id: string | null;
  entity_name: string | null;
  actor: string | null;
  created_at: string;
}

const MODULE_META: Record<string, { label: string; color: string; bg: string; icon: React.ElementType }> = {
  dairy:   { label: 'Dairy',   color: 'text-amber-700',   bg: 'bg-amber-100',   icon: Milk      },
  poultry: { label: 'Poultry', color: 'text-purple-700',  bg: 'bg-purple-100',  icon: Bird      },
  paper:   { label: 'Paper',   color: 'text-emerald-700', bg: 'bg-emerald-100', icon: Factory   },
  finance: { label: 'Finance', color: 'text-blue-700',    bg: 'bg-blue-100',    icon: DollarSign },
  tasks:   { label: 'Tasks',   color: 'text-orange-700',  bg: 'bg-orange-100',  icon: ClipboardList },
};

function relativeTime(ts: string): string {
  const diff = Date.now() - new Date(ts).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1)  return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24)  return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7)  return `${days}d ago`;
  return new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default async function ActivitiesPage() {
  const user = await getServerUser();
  if (!user && !IS_DEMO) redirect('/api/clear-session');

  let items: ActivityItem[] = [];
  try {
    const res = await serverApi<{ success: boolean; data: ActivityItem[] }>('/api/v1/activities?limit=100');
    if (res.success) items = res.data;
  } catch {
    // Show empty state
  }

  // Group by date
  const grouped = new Map<string, ActivityItem[]>();
  for (const item of items) {
    const dateKey = new Date(item.created_at).toLocaleDateString('en-IN', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    });
    if (!grouped.has(dateKey)) grouped.set(dateKey, []);
    grouped.get(dateKey)!.push(item);
  }

  return (
    <div className="p-6 max-w-3xl mx-auto">
      {/* Page header */}
      <div className="flex items-center gap-3 mb-6">
        <div className="p-2.5 rounded-xl bg-brand-navy-900 text-white">
          <Activity className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Activity Feed</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Recent events across all business modules
          </p>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-200 dark:border-gray-700 p-16 text-center">
          <Activity className="w-10 h-10 mx-auto text-gray-300 dark:text-gray-600 mb-3" />
          <p className="text-gray-500 dark:text-gray-400 font-medium">No activity yet</p>
          <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">
            Events will appear here as records are created across modules.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {Array.from(grouped.entries()).map(([date, group]) => (
            <section key={date}>
              {/* Date separator */}
              <div className="flex items-center gap-3 mb-4">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-500 dark:text-gray-400">
                  <Clock className="w-3.5 h-3.5" />
                  {date}
                </div>
                <div className="flex-1 h-px bg-gray-100 dark:bg-gray-800" />
              </div>

              {/* Timeline */}
              <div className="relative">
                <div className="absolute left-5 top-0 bottom-0 w-px bg-gray-100 dark:bg-gray-800" />
                <ul className="space-y-3">
                  {group.map((item) => {
                    const meta = MODULE_META[item.module] ?? {
                      label: item.module, color: 'text-gray-700', bg: 'bg-gray-100', icon: Activity,
                    };
                    const Icon = meta.icon;
                    return (
                      <li key={item.id} className="flex gap-4 pl-0">
                        {/* Circle on timeline */}
                        <div
                          className={`relative z-10 flex items-center justify-center w-10 h-10 rounded-full shrink-0 ${meta.bg}`}
                        >
                          <Icon className={`w-4 h-4 ${meta.color}`} />
                        </div>

                        {/* Content */}
                        <div className="flex-1 min-w-0 bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 px-4 py-3 shadow-sm">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm text-gray-800 dark:text-gray-200 leading-snug">
                              {item.description}
                            </p>
                            <span className="text-xs text-gray-400 shrink-0 mt-0.5">
                              {relativeTime(item.created_at)}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mt-1.5">
                            <span
                              className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${meta.bg} ${meta.color}`}
                            >
                              {meta.label}
                            </span>
                            {item.actor && (
                              <span className="text-xs text-gray-400">by {item.actor}</span>
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
