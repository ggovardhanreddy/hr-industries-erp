'use client';

import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { useAdminAuth } from '@/components/auth/AdminAuth';
import { FolderOpen, FileText, Image as ImageIcon, Download, Upload, Eye, RefreshCw, Archive, ArchiveRestore, Search } from 'lucide-react';

interface Doc { id: string; document_type: string; document_number?: string; industry?: string; file_name: string; file_size?: number; mime_type?: string; description?: string; version?: number; created_at: string }

const DOC_TYPES = ['invoice', 'bill', 'receipt', 'contract', 'licence', 'medical', 'report', 'photo', 'general'];
const size = (b?: number) => (!b ? '—' : b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(2)} MB`);
const unwrap = (d: any) => (Array.isArray(d) ? d : d?.data ?? []);
const base = '/api/v1/documents';

async function send(url: string, form: FormData) {
  const res = await fetch(url, { method: 'POST', body: form, credentials: 'include' });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.success === false) throw new Error(j.error?.toString?.() || `Upload failed (${res.status})`);
  return j;
}

export function DocumentsView() {
  const { requireAdmin, admin, ready } = useAdminAuth();
  const qc = useQueryClient();
  const [archived, setArchived] = useState(false);
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [upType, setUpType] = useState('general');
  const [desc, setDesc] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ url: string; name: string; mime: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const replaceRef = useRef<HTMLInputElement>(null);
  const replaceId = useRef<string | null>(null);

  const qs = new URLSearchParams({ ...(archived ? { archived: 'true' } : {}), ...(q ? { q } : {}), ...(type ? { document_type: type } : {}) }).toString();
  const list = useQuery({ queryKey: ['documents', qs, !!admin], enabled: !!admin, queryFn: () => api.get<any>(`${base}${qs ? `?${qs}` : ''}`).then(unwrap) });
  const docs = (list.data ?? []) as Doc[];
  const refresh = () => qc.invalidateQueries({ queryKey: ['documents'] });
  const guard = async (fn: () => Promise<unknown>, ok: string) => { if (!(await requireAdmin())) return; try { await fn(); setMsg(ok); refresh(); } catch (e: any) { setMsg(e.message || 'Failed'); } };

  const upload = (f: File) => guard(async () => { const fd = new FormData(); fd.append('file', f); fd.append('document_type', upType); if (desc) fd.append('description', desc); await send(base + '/upload', fd); setDesc(''); }, `${f.name} uploaded`);
  const replace = (f: File) => guard(async () => { const fd = new FormData(); fd.append('file', f); await send(`${base}/${replaceId.current}/replace`, fd); }, 'File replaced (previous version kept)');
  const fetchBlob = async (d: Doc, inline: boolean) => {
    const r = await fetch(`${base}/${d.id}/download${inline ? '?inline=1' : ''}`, { credentials: 'include' });
    if (!r.ok) throw new Error('Could not open the file');
    return URL.createObjectURL(await r.blob());
  };
  const download = (d: Doc) => guard(async () => { const url = await fetchBlob(d, false); const a = document.createElement('a'); a.href = url; a.download = d.file_name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000); }, `Downloading ${d.file_name}`);
  const view = (d: Doc) => guard(async () => setPreview({ url: await fetchBlob(d, true), name: d.file_name, mime: d.mime_type ?? '' }), 'Preview opened');

  const inp = 'px-3 py-2 text-sm border border-gray-200 rounded-lg';
  return (
    <div className="p-4 md:p-6 space-y-5 max-w-6xl mx-auto">
      <div className="flex items-center gap-2"><FolderOpen className="w-6 h-6 text-[#142B45]" /><h1 className="text-2xl font-bold text-gray-900">Documents</h1></div>
      {!admin ? (
        <div className="bg-white rounded-xl border p-6 text-sm text-gray-600 flex items-center justify-between gap-3">
          <span>Documents are private. Administrators can sign in to upload, preview and download them.</span>
          <button disabled={!ready} onClick={() => requireAdmin()} className="px-3 py-2 bg-amber-600 text-white rounded-lg">Admin sign in</button>
        </div>
      ) : (<>
        <div className="bg-white rounded-xl border border-gray-100 p-4 flex flex-wrap items-center gap-3">
          <select value={upType} onChange={e => setUpType(e.target.value)} className={inp} aria-label="Document type">{DOC_TYPES.map(t => <option key={t}>{t}</option>)}</select>
          <input value={desc} onChange={e => setDesc(e.target.value)} placeholder="Description (optional)" className={`${inp} flex-1 min-w-48`} />
          <input ref={fileRef} type="file" hidden accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.doc,.docx,.xls,.xlsx,.csv,.txt" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) upload(f); }} />
          <button onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5 px-3 py-2 bg-amber-600 text-white rounded-lg text-sm font-medium"><Upload className="w-4 h-4" />Upload</button>
          <p className="w-full text-xs text-gray-400">PDF, images, Word, Excel, CSV or text, up to 10 MB. Files are stored privately.</p>
        </div>
        <input ref={replaceRef} type="file" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) replace(f); }} />
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative"><Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search name, description" className={`${inp} pl-9 w-64`} /></div>
          <select value={type} onChange={e => setType(e.target.value)} className={inp}><option value="">All types</option>{DOC_TYPES.map(t => <option key={t}>{t}</option>)}</select>
          <div className="inline-flex rounded-lg border overflow-hidden text-sm">
            <button onClick={() => setArchived(false)} className={`px-3 py-2 ${!archived ? 'bg-gray-900 text-white' : ''}`}>Active</button>
            <button onClick={() => setArchived(true)} className={`px-3 py-2 ${archived ? 'bg-gray-900 text-white' : ''}`}>Archived</button>
          </div>
        </div>
        {msg && <p role="status" className="text-sm text-emerald-800 bg-emerald-50 p-3 rounded-lg">{msg}</p>}
        <div className="bg-white rounded-xl border border-gray-100 divide-y divide-gray-50">
          {list.isLoading ? <p className="p-8 text-center text-sm text-gray-400">Loading…</p> : list.error ? <p className="p-8 text-center text-sm text-red-600">Could not load documents. <button className="underline" onClick={() => list.refetch()}>Retry</button></p>
            : docs.length === 0 ? <p className="p-12 text-center text-sm text-gray-400">{archived ? 'No archived documents.' : 'No documents yet. Use Upload to add one.'}</p>
            : docs.map(d => (
              <div key={d.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                {(d.mime_type ?? '').startsWith('image/') ? <ImageIcon className="w-5 h-5 text-blue-500" /> : <FileText className="w-5 h-5 text-gray-500" />}
                <div className="flex-1 min-w-48"><p className="text-sm font-medium text-gray-900 truncate">{d.file_name}{(d.version ?? 1) > 1 && <span className="ml-2 text-xs text-gray-400">v{d.version}</span>}</p>
                  <p className="text-xs text-gray-400">{d.document_type} · {size(d.file_size)} · {d.created_at?.slice(0, 10)}{d.description ? ` · ${d.description}` : ''}</p></div>
                <div className="flex items-center gap-3 text-xs">
                  <button className="inline-flex items-center gap-1 text-gray-700 hover:underline" onClick={() => view(d)}><Eye className="w-3.5 h-3.5" />View</button>
                  <button className="inline-flex items-center gap-1 text-gray-700 hover:underline" onClick={() => download(d)}><Download className="w-3.5 h-3.5" />Download</button>
                  {!archived ? (<>
                    <button className="inline-flex items-center gap-1 text-blue-700 hover:underline" onClick={() => { replaceId.current = d.id; replaceRef.current?.click(); }}><RefreshCw className="w-3.5 h-3.5" />Replace</button>
                    <button className="inline-flex items-center gap-1 text-red-700 hover:underline" onClick={() => { if (window.confirm(`Archive ${d.file_name}? The file is kept and can be restored.`)) guard(() => api.delete(`${base}/${d.id}`), 'Document archived'); }}><Archive className="w-3.5 h-3.5" />Archive</button>
                  </>) : <button className="inline-flex items-center gap-1 text-emerald-700 hover:underline" onClick={() => guard(() => api.post(`${base}/${d.id}/restore`, {}), 'Document restored')}><ArchiveRestore className="w-3.5 h-3.5" />Restore</button>}
                </div>
              </div>))}
        </div>
      </>)}
      {preview && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-xl w-full max-w-4xl h-[85vh] flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b"><p className="text-sm font-medium truncate">{preview.name}</p>
              <button className="text-sm px-3 py-1" onClick={() => { URL.revokeObjectURL(preview.url); setPreview(null); }}>Close</button></div>
            {preview.mime.startsWith('image/') ? <img src={preview.url} alt={preview.name} className="flex-1 object-contain min-h-0" />
              : preview.mime === 'application/pdf' || preview.mime === 'text/plain' ? <iframe src={preview.url} title={preview.name} className="flex-1 w-full" />
              : <p className="p-8 text-sm text-gray-600">Preview is not available for this file type. Use Download to open it.</p>}
          </div></div>)}
    </div>
  );
}
