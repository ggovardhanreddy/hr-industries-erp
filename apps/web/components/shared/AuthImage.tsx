'use client';

import { useEffect, useState } from 'react';
import { fetchImageObjectUrl } from '@/lib/api/upload';

/** Shows an image stored in private R2 (served by the API). Legacy absolute URLs are shown as-is. */
export function AuthImage({ src, alt, className, fallback }: { src?: string | null; alt: string; className?: string; fallback?: React.ReactNode }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    setUrl(null);
    if (!src) return;
    if (!src.startsWith('/api/')) { setUrl(src); return; }
    let revoked: string | null = null;
    let cancelled = false;
    fetchImageObjectUrl(src)
      .then((u) => { if (cancelled) URL.revokeObjectURL(u); else { revoked = u; setUrl(u); } })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; if (revoked) URL.revokeObjectURL(revoked); };
  }, [src]);

  if (!src || failed || !url) return <>{fallback ?? null}</>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={alt} className={className} onError={() => setFailed(true)} />;
}
