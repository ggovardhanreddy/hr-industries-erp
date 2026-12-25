'use client';

import { useState, useRef, useCallback } from 'react';
import { Camera, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://hrgroups-api.govardhan-reddy-g-94.workers.dev';

function getToken() {
  if (typeof document === 'undefined') return null;
  return document.cookie.match(/hrg_session=([^;]+)/)?.[1] ?? null;
}

export interface PhotoUploadProps {
  currentUrl?: string;
  entityType: string;
  entityId: string;
  onUpload: (url: string) => void;
  shape?: 'circle' | 'rect';
  size?: 'sm' | 'md' | 'lg';
  placeholder?: string;
}

const sizeMap = { sm: 'w-12 h-12', md: 'w-20 h-20', lg: 'w-24 h-24' };
const emojiSize = { sm: 'text-2xl', md: 'text-3xl', lg: 'text-4xl' };
const radiusMap = { circle: 'rounded-full', rect: 'rounded-2xl' };

export function PhotoUpload({ currentUrl, entityType, entityId, onUpload, shape='rect', size='lg', placeholder='🐄' }: PhotoUploadProps) {
  const [previewUrl, setPreviewUrl] = useState<string|null>(null);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string|null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const displayUrl = previewUrl ?? currentUrl;

  const handleChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    const local = URL.createObjectURL(file);
    setPreviewUrl(local);
    setUploading(true);
    setProgress(10);
    try {
      const token = getToken();
      const fd = new FormData();
      fd.append('file', file);
      fd.append('entity_type', entityType);
      fd.append('entity_id', entityId);
      const timer = setInterval(() => setProgress(p => Math.min(p+15, 85)), 300);
      const res = await fetch(`${API_URL}/api/v1/documents/upload`, { method: 'POST', headers: token?{Authorization:`Bearer ${token}`}:{}, body: fd });
      clearInterval(timer);
      const json = await res.json() as { success: boolean; data?: { url: string }; error?: string };
      if (!res.ok || !json.success) throw new Error(json.error ?? 'Upload failed');
      setProgress(100);
      onUpload(json.data!.url);
      setTimeout(() => { setPreviewUrl(null); setProgress(0); setUploading(false); }, 500);
    } catch (err: unknown) {
      URL.revokeObjectURL(local);
      setPreviewUrl(null); setProgress(0); setUploading(false);
      setError(err instanceof Error ? err.message : 'Upload failed');
    }
    if (fileRef.current) fileRef.current.value = '';
  }, [entityType, entityId, onUpload]);

  return (
    <div className="relative inline-block group">
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleChange} />
      <button type="button" onClick={() => fileRef.current?.click()}
        className={cn('relative overflow-hidden border-2 border-amber-200 dark:border-amber-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400', sizeMap[size], radiusMap[shape])}
        title="Change photo"
      >
        {displayUrl ? (
          <img src={displayUrl} alt="Entity photo" className="w-full h-full object-cover" />
        ) : (
          <div className={cn('w-full h-full flex items-center justify-center bg-amber-50 dark:bg-amber-900/30')}>
            <span className={emojiSize[size]}>{placeholder}</span>
          </div>
        )}
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity">
          <Camera className="w-5 h-5 text-white" />
          <span className="text-xs text-white font-medium leading-none">Change</span>
        </div>
        {uploading && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/40">
            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
          </div>
        )}
      </button>
      {uploading && progress > 0 && (
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/20 overflow-hidden">
          <div className="h-full bg-amber-400 transition-all duration-300" style={{ width: `${progress}%` }} />
        </div>
      )}
      {error && (
        <div className="absolute top-full left-1/2 -translate-x-1/2 mt-1 z-10">
          <div className="flex items-center gap-1.5 bg-red-600 text-white text-xs rounded px-2.5 py-1.5 shadow-lg whitespace-nowrap">
            <X className="w-3 h-3 flex-shrink-0" />{error}
          </div>
        </div>
      )}
    </div>
  );
}
