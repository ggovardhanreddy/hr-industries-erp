'use client';

import Link from 'next/link';
import { FlaskConical, Lock, X } from 'lucide-react';
import { useState } from 'react';

/**
 * DemoBanner — sticky amber bar shown when NEXT_PUBLIC_DEMO_MODE=true.
 * Gives clear visual indication that the app is in read-only demo mode.
 */
export function DemoBanner() {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;

  return (
    <div
      role="banner"
      aria-label="Demo mode indicator"
      className="relative z-50 flex items-center justify-between gap-3 px-4 py-2
                 bg-amber-400 text-amber-950 text-xs font-semibold
                 border-b border-amber-500 select-none"
    >
      {/* Left — icon + message */}
      <div className="flex items-center gap-2 min-w-0">
        <FlaskConical className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden sm:inline font-bold tracking-wide uppercase mr-1">Demo Mode</span>
        <Lock className="w-3 h-3 shrink-0" />
        <span className="truncate">
          Read-only preview — data is real but{' '}
          <strong>no changes can be saved</strong>.
          Financial &amp; admin operations are disabled.
        </span>
      </div>

      {/* Right — sign-in link + dismiss */}
      <div className="flex items-center gap-3 shrink-0">
        <Link
          href="/auth/login"
          className="hidden sm:inline-flex items-center gap-1 px-3 py-1 rounded-md
                     bg-amber-950 text-amber-50 hover:bg-amber-900 transition-colors
                     text-xs font-semibold whitespace-nowrap"
          onClick={() => {
            // Clear demo mode cookie check — real login flow handles the rest
          }}
        >
          Sign in →
        </Link>
        <button
          onClick={() => setDismissed(true)}
          aria-label="Dismiss demo mode banner"
          className="p-0.5 rounded hover:bg-amber-500 transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
