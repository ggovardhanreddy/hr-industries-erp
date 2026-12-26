'use client';

import { useEffect, useState } from 'react';
import { Archive, Loader2, Trash2, X } from 'lucide-react';
import { api } from '@/lib/api/client';

interface CowLite { id: string; name?: string | null; cow_id?: string; ear_tag?: string | null }
interface Deps { dependencies: Record<string, number>; total: number; can_delete_permanently: boolean }

/**
 * Delete flow for a cow. Archive is the default and keeps all history. Permanent deletion is offered
 * only when nothing links to the cow, and needs a second explicit confirmation (typing the ear tag).
 */
export function CowArchiveDialog({ cow, onClose, onDone }: { cow: CowLite; onClose: () => void; onDone: (kind: 'archived' | 'deleted') => void }) {
  const [deps, setDeps] = useState<Deps | null>(null);
  const [step, setStep] = useState<'confirm' | 'permanent'>('confirm');
  const [typed, setTyped] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const label = cow.name || cow.cow_id || 'this cow';
  const tag = cow.ear_tag || cow.id;

  useEffect(() => {
    api.get<any>(`/api/v1/dairy/cows/${cow.id}/dependencies`).then((r) => setDeps(r.data)).catch(() => setDeps({ dependencies: {}, total: -1, can_delete_permanently: false }));
  }, [cow.id]);

  const archive = async () => {
    setBusy(true); setError(null);
    try { await api.delete(`/api/v1/dairy/cows/${cow.id}${reason ? `?reason=${encodeURIComponent(reason)}` : ''}`); onDone('archived'); }
    catch (e: any) { setError(e.message || 'Could not archive'); } finally { setBusy(false); }
  };
  const destroy = async () => {
    setBusy(true); setError(null);
    try { await api.delete(`/api/v1/dairy/cows/${cow.id}?permanent=true`, { 'X-Confirm-Delete': tag }); onDone('deleted'); }
    catch (e: any) { setError(e.message || 'Could not delete'); } finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md bg-white dark:bg-gray-900 rounded-2xl shadow-2xl p-6 space-y-4">
        <div className="flex items-start justify-between">
          <h2 className="font-semibold text-gray-900 dark:text-white">Are you sure you want to delete this cow?</h2>
          <button onClick={onClose} aria-label="Close" className="text-gray-400 hover:text-gray-600"><X className="w-4 h-4" /></button>
        </div>
        <div className="rounded-lg bg-gray-50 dark:bg-gray-800 p-3 text-sm">
          <p className="font-medium text-gray-900 dark:text-white">{label}</p>
          <p className="text-gray-500">Ear tag: {cow.ear_tag || '—'}</p>
        </div>

        {!deps ? <p className="text-sm text-gray-400 flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" />Checking linked records…</p> : step === 'confirm' ? (
          <>
            {deps.total !== 0 && (
              <div className="text-sm text-amber-900 bg-amber-50 rounded-lg p-3 space-y-1">
                {deps.total > 0 ? (
                  <>
                    <p><b>Permanent deletion is not available</b> because this cow has linked history:</p>
                    <ul className="list-disc ml-5">{Object.entries(deps.dependencies).map(([k, n]) => <li key={k}>{n} × {k.replace(/_/g, ' ')}</li>)}</ul>
                    <p>Archive keeps all of it and the cow can be restored later.</p>
                  </>
                ) : <p>Could not check linked records, so only Archive is offered.</p>}
              </div>
            )}
            {deps.total === 0 && <p className="text-sm text-gray-600">No linked records. You can archive (recommended, reversible) or delete permanently.</p>}
            <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (optional), e.g. sold, died" maxLength={300}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white text-gray-900" />
            {error && <p role="alert" className="text-sm text-red-700 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <button onClick={onClose} className="px-4 py-2 text-sm rounded-lg border border-gray-300 text-gray-700">Cancel</button>
              {deps.can_delete_permanently && (
                <button onClick={() => setStep('permanent')} className="px-4 py-2 text-sm rounded-lg border border-red-300 text-red-700 hover:bg-red-50 inline-flex items-center gap-1.5"><Trash2 className="w-4 h-4" />Delete permanently…</button>
              )}
              <button onClick={archive} disabled={busy} className="px-4 py-2 text-sm rounded-lg bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-60 inline-flex items-center gap-1.5">
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Archive className="w-4 h-4" />}Archive cow
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm text-red-800 bg-red-50 rounded-lg p-3">This permanently removes the record and cannot be undone. Type the ear tag <b>{tag}</b> to confirm.</p>
            <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={tag} autoFocus className="w-full px-3 py-2 border border-red-300 rounded-lg text-sm bg-white text-gray-900" />
            {error && <p role="alert" className="text-sm text-red-700 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
            <div className="flex justify-end gap-2">
              <button onClick={() => setStep('confirm')} className="px-4 py-2 text-sm rounded-lg border border-gray-300 text-gray-700">Back</button>
              <button onClick={destroy} disabled={busy || typed !== tag} className="px-4 py-2 text-sm rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 inline-flex items-center gap-1.5">
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}Delete permanently
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
