'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, Loader2, Trash2, X } from 'lucide-react';
import { AuthImage } from '@/components/shared/AuthImage';
import { listPhotos, removePhoto, uploadPhoto, validatePhoto, type PhotoEntity } from '@/lib/api/upload';

/** Upload / replace / view / remove photos for a cow, calf or medicine. */
export function PhotoDialog({ entityType, entityId, title, currentUrl, onChanged, onClose }: {
  entityType: PhotoEntity; entityId: string; title: string; currentUrl?: string | null;
  onChanged: () => void; onClose: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<{ id: string; url: string; is_primary: number; created_at: string; archived_at: string | null }[]>([]);

  const loadHistory = () => listPhotos(entityType, entityId).then(setHistory).catch(() => setHistory([]));
  useEffect(() => { loadHistory(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [entityId]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  function choose(f: File | undefined) {
    if (!f) return;
    const problem = validatePhoto(f);
    if (problem) { setError(problem); return; }
    setError(null); setFile(f);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(URL.createObjectURL(f)); // preview only; never stored
  }

  async function save() {
    if (!file) return;
    setBusy(true); setError(null);
    try { await uploadPhoto(entityType, entityId, file, true); setFile(null); setPreview(null); await loadHistory(); onChanged(); }
    catch (e: any) { setError(e.message || 'Upload failed'); }
    finally { setBusy(false); }
  }

  async function remove(id: string) {
    setBusy(true); setError(null);
    try { await removePhoto(id); await loadHistory(); onChanged(); }
    catch (e: any) { setError(e.message || 'Could not remove photo'); }
    finally { setBusy(false); }
  }

  const active = history.filter((h) => !h.archived_at);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white dark:bg-gray-900 rounded-xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
          <h2 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2"><Camera className="w-4 h-4" /> {title}</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"><X className="w-4 h-4" /></button>
        </div>
        <div className="p-4 space-y-4">
          {error && <p className="text-sm text-red-600 bg-red-50 p-2 rounded-lg">{error}</p>}
          <div className="flex justify-center">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="Preview" className="w-48 h-48 object-cover rounded-xl border" />
            ) : (
              <AuthImage src={currentUrl} alt={title} className="w-48 h-48 object-cover rounded-xl border"
                fallback={<div className="w-48 h-48 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-sm text-gray-400">No photo yet</div>} />
            )}
          </div>
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ''; }} />
          <div className="flex flex-wrap gap-2 justify-center">
            <button onClick={() => input.current?.click()} disabled={busy} className="px-3 py-2 text-sm rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-gray-200">
              {currentUrl || active.length ? 'Choose replacement' : 'Choose photo'}
            </button>
            {file && (
              <>
                <button onClick={save} disabled={busy} className="px-3 py-2 text-sm rounded-lg bg-[#176B4A] text-white hover:bg-green-700 flex items-center gap-1">
                  {busy && <Loader2 className="w-3 h-3 animate-spin" />} Save photo
                </button>
                <button onClick={() => { setFile(null); setPreview(null); }} className="px-3 py-2 text-sm rounded-lg text-gray-600 hover:bg-gray-100">Cancel</button>
              </>
            )}
          </div>
          <p className="text-xs text-gray-400 text-center">JPEG, PNG or WebP, up to 5 MB. Stored privately.</p>
          {active.length > 0 && (
            <div>
              <p className="text-xs font-medium text-gray-500 mb-2">Photo history</p>
              <div className="grid grid-cols-3 gap-2">
                {active.map((h) => (
                  <div key={h.id} className="relative group">
                    <AuthImage src={h.url} alt="Photo" className="w-full h-20 object-cover rounded-lg border" />
                    {h.is_primary ? <span className="absolute top-1 left-1 text-[10px] bg-green-600 text-white px-1 rounded">Current</span> : null}
                    <button onClick={() => remove(h.id)} disabled={busy} title="Remove photo" className="absolute top-1 right-1 p-1 rounded bg-white/90 text-red-600 opacity-0 group-hover:opacity-100">
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
