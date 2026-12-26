'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Archive, Loader2, Trash2 } from 'lucide-react';
import { api } from '@/lib/api/client';
import { useAdminAuth } from '@/components/auth/AdminAuth';

/**
 * Admin-only Delete / Archive for a record. `mode="archive"` keeps history and is reversible;
 * `mode="remove"` deletes a log line after an explicit confirmation (the full row is kept in the audit log).
 * Clicking asks for administrator sign-in first if nobody is signed in.
 */
export function RemoveRecordButton({ kind, id, label, mode }: { kind: string; id: string; label: string; mode: 'archive' | 'remove' }) {
  const { requireAdmin } = useAdminAuth();
  const qc = useQueryClient();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const archive = mode === 'archive';

  const go = async () => {
    setBusy(true); setError(null);
    try {
      await api.delete(`/api/v1/records/${kind}/${id}`, archive ? undefined : { 'X-Confirm-Delete': 'delete' });
      setOpen(false); qc.invalidateQueries(); router.refresh();
    } catch (e: any) { setError(e.message || 'Could not complete'); } finally { setBusy(false); }
  };

  return (
    <>
      <button onClick={async () => { if (await requireAdmin()) setOpen(true); }} title={archive ? 'Archive' : 'Delete'}
        className="inline-flex items-center gap-1 text-xs text-red-600 hover:text-red-800">
        {archive ? <Archive className="w-3.5 h-3.5" /> : <Trash2 className="w-3.5 h-3.5" />}{archive ? 'Archive' : 'Delete'}
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm bg-white dark:bg-gray-900 rounded-2xl shadow-2xl p-6 space-y-4">
            <h2 className="font-semibold text-gray-900 dark:text-white">{archive ? 'Archive' : 'Delete'} “{label}”?</h2>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              {archive ? 'It disappears from active lists. All history is kept and an administrator can restore it.'
                       : 'This removes the record. A full copy is kept in the audit history. It cannot be undone from the screen.'}
            </p>
            {error && <p role="alert" className="text-sm text-red-700 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
            <div className="flex justify-end gap-2">
              <button onClick={() => setOpen(false)} className="px-4 py-2 text-sm rounded-lg border border-gray-300 text-gray-700">Cancel</button>
              <button onClick={go} disabled={busy} className="px-4 py-2 text-sm rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-60 inline-flex items-center gap-1.5">
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}{archive ? 'Archive' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
