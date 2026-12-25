'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Tag, ChevronDown, ChevronUp, Plus, X, CheckCircle } from 'lucide-react';
import { cn, formatDate } from '@/lib/utils';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://hrgroups-api.govardhan-reddy-g-94.workers.dev';

function getToken() {
  if (typeof document === 'undefined') return null;
  return document.cookie.match(/hrg_session=([^;]+)/)?.[1] ?? null;
}

async function apiCall<T>(path: string, options?: RequestInit): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, { headers: { 'Content-Type': 'application/json', ...(token?{Authorization:`Bearer ${token}`}:{}) }, ...options });
  const data = await res.json();
  if (!res.ok) throw new Error((data as any).error || 'API error');
  return data as T;
}

interface EarTagRecord { id: string; ear_tag: string; assigned_date: string; retired_date?: string; reason?: string; }
interface EarTagHistoryProps { entityType: 'cow' | 'calf'; entityId: string; currentTag?: string; }

const reasonLabels: Record<string, string> = {
  tag_lost: 'Tag Lost', tag_replaced: 'Tag Replaced', initial_assignment: 'Initial Assignment',
};

export function EarTagHistory({ entityType, entityId, currentTag }: EarTagHistoryProps) {
  const qc = useQueryClient();
  const [expanded, setExpanded] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ ear_tag: '', assigned_date: new Date().toISOString().split('T')[0], reason: 'tag_replaced' as 'tag_lost'|'tag_replaced'|'initial_assignment' });
  const [formError, setFormError] = useState<string|null>(null);
  const basePath = `/api/v1/dairy/${entityType}s/${entityId}/ear-tags`;

  const { data: history = [] } = useQuery({
    queryKey: ['ear-tags', entityType, entityId],
    queryFn: () => apiCall<{ success: boolean; data: EarTagRecord[] }>(basePath).then(r => r.data),
    enabled: expanded || showForm,
  });

  const mutation = useMutation({
    mutationFn: (body: typeof form) => apiCall(basePath, { method: 'POST', body: JSON.stringify(body) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ear-tags', entityType, entityId] });
      qc.invalidateQueries({ queryKey: [entityType === 'cow' ? 'cow' : 'calf', entityId] });
      setShowForm(false);
      setForm({ ear_tag: '', assigned_date: new Date().toISOString().split('T')[0], reason: 'tag_replaced' });
      setFormError(null);
    },
    onError: (err: Error) => setFormError(err.message),
  });

  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
      <div className="flex items-center justify-between p-4">
        <div className="flex items-center gap-3">
          <Tag className="w-4 h-4 text-amber-500 flex-shrink-0" />
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400">Current Ear Tag</p>
            <p className="text-lg font-bold text-gray-900 dark:text-white font-mono">{currentTag ?? '—'}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => { setShowForm(true); setExpanded(true); }}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#176B4A] hover:bg-green-700 rounded-lg transition-colors">
            <Plus className="w-3.5 h-3.5" /> Replace Tag
          </button>
          <button onClick={() => setExpanded(v=>!v)}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
            History {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {showForm && (
        <div className="border-t border-gray-100 dark:border-gray-800 p-4 bg-green-50/40 dark:bg-green-900/10">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-semibold text-gray-900 dark:text-white">Replace Ear Tag</p>
            <button onClick={() => { setShowForm(false); setFormError(null); }} className="text-gray-400 hover:text-gray-600"><X className="w-4 h-4" /></button>
          </div>
          <form onSubmit={e => { e.preventDefault(); if (!form.ear_tag.trim()) { setFormError('Ear tag is required'); return; } mutation.mutate(form); }} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">New Ear Tag *</label>
                <input type="text" value={form.ear_tag} onChange={e=>setForm(f=>({...f,ear_tag:e.target.value}))} placeholder="e.g. HR-2847" required
                  className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#176B4A]" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">Assigned Date</label>
                <input type="date" value={form.assigned_date} onChange={e=>setForm(f=>({...f,assigned_date:e.target.value}))}
                  className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#176B4A]" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">Reason</label>
                <select value={form.reason} onChange={e=>setForm(f=>({...f,reason:e.target.value as typeof form.reason}))}
                  className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#176B4A]">
                  <option value="initial_assignment">Initial Assignment</option>
                  <option value="tag_lost">Tag Lost</option>
                  <option value="tag_replaced">Tag Replaced</option>
                </select>
              </div>
            </div>
            {formError && <p className="text-xs text-red-600">{formError}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => { setShowForm(false); setFormError(null); }}
                className="px-3 py-1.5 text-xs font-medium text-gray-600 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                Cancel
              </button>
              <button type="submit" disabled={mutation.isPending}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#176B4A] hover:bg-green-700 disabled:opacity-50 rounded-lg transition-colors">
                {mutation.isPending ? <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <CheckCircle className="w-3.5 h-3.5" />}
                Save Tag
              </button>
            </div>
          </form>
        </div>
      )}

      {expanded && (
        <div className="border-t border-gray-100 dark:border-gray-800">
          {history.length === 0 ? (
            <div className="p-6 text-center">
              <Tag className="w-8 h-8 text-gray-200 dark:text-gray-700 mx-auto mb-2" />
              <p className="text-xs text-gray-400">No ear tag history recorded</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-gray-100 dark:border-gray-800 text-gray-400">
                    <th className="text-left px-4 py-2.5">Tag Number</th>
                    <th className="text-left px-3 py-2.5">Assigned</th>
                    <th className="text-left px-3 py-2.5">Retired</th>
                    <th className="text-left px-4 py-2.5">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                  {history.map((tag, idx) => (
                    <tr key={tag.id} className={cn('hover:bg-gray-50 dark:hover:bg-gray-800/50', idx===0&&'font-semibold')}>
                      <td className="px-4 py-2.5 font-mono text-gray-900 dark:text-white">
                        {tag.ear_tag}
                        {idx===0&&!tag.retired_date&&<span className="ml-2 text-xs px-1.5 py-0.5 rounded-full bg-green-100 text-green-700 font-normal">Current</span>}
                      </td>
                      <td className="px-3 py-2.5 text-gray-600 dark:text-gray-300">{formatDate(tag.assigned_date)}</td>
                      <td className="px-3 py-2.5 text-gray-500">{tag.retired_date ? formatDate(tag.retired_date) : '—'}</td>
                      <td className="px-4 py-2.5 text-gray-500">{tag.reason ? reasonLabels[tag.reason]??tag.reason : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
