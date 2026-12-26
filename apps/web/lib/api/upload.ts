// Photo helpers. Images live in private R2 and are read through the authenticated API.
const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://hrgroups-api.govardhan-reddy-g-94.workers.dev';

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export type PhotoEntity = 'cow' | 'calf' | 'medicine';

function getToken(): string | null {
  if (typeof document === 'undefined') return null;
  const m = document.cookie.match(/hrg_session=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

function authHeaders(): Record<string, string> {
  const t = getToken();
  return t ? { Authorization: `Bearer ${t}` } : {};
}

/** Returns an error message, or null when the file is acceptable. */
export function validatePhoto(file: File): string | null {
  if (!PHOTO_TYPES.includes(file.type)) return 'Only JPEG, PNG or WebP images are allowed';
  if (file.size > MAX_PHOTO_BYTES) return 'Image must be 5 MB or smaller';
  if (file.size === 0) return 'Image is empty';
  return null;
}

export async function uploadPhoto(entityType: PhotoEntity, entityId: string, file: File, makePrimary = true) {
  const problem = validatePhoto(file);
  if (problem) throw new Error(problem);
  const fd = new FormData(); // no Content-Type header: the browser adds the multipart boundary
  fd.append('file', file);
  fd.append('entity_type', entityType);
  fd.append('entity_id', entityId);
  fd.append('make_primary', makePrimary ? '1' : '0');
  const res = await fetch(`${API_URL}/api/v1/media/upload`, { method: 'POST', headers: authHeaders(), body: fd, credentials: 'include' });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json?.success) throw new Error(json?.error || `Upload failed (${res.status})`);
  return json.data as { id: string; url: string };
}

export async function removePhoto(photoId: string) {
  const res = await fetch(`${API_URL}/api/v1/media/${photoId}`, { method: 'DELETE', headers: authHeaders(), credentials: 'include' });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json?.success) throw new Error(json?.error || `Could not remove photo (${res.status})`);
}

export async function listPhotos(entityType: PhotoEntity, entityId: string) {
  const res = await fetch(`${API_URL}/api/v1/media/${entityType}/${entityId}`, { headers: authHeaders(), credentials: 'include' });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error || 'Could not load photos');
  return (json.data ?? []) as { id: string; url: string; is_primary: number; created_at: string; archived_at: string | null }[];
}

/** Fetches a private image through the API and returns a temporary object URL for display only. */
export async function fetchImageObjectUrl(path: string): Promise<string> {
  const res = await fetch(`${API_URL}${path}`, { headers: authHeaders(), credentials: 'include' });
  if (!res.ok) throw new Error(`Image not available (${res.status})`);
  return URL.createObjectURL(await res.blob());
}
