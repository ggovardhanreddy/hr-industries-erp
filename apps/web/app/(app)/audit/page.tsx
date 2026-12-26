export const runtime = 'edge';

import type { Metadata } from 'next';
import { serverApi, ApiError } from '@/lib/api/server';

export const metadata: Metadata = { title: 'Audit history – HR INDUSTRIES' };

interface Row {
  id: string; created_at_ist: string; username: string | null; action: string; module: string | null;
  record_id: string | null; method: string | null; path: string | null; http_status: number | null; success: number;
  ip_address: string | null; old_data: string | null; new_data: string | null;
}

export default async function AuditPage({ searchParams }: { searchParams: { module?: string } }) {
  let rows: Row[] = []; let failure: string | null = null;
  try {
    const q = searchParams.module ? `&module=${encodeURIComponent(searchParams.module)}` : '';
    rows = ((await serverApi<any>(`/api/v1/auth/audit-log?limit=300${q}`)).data ?? []) as Row[];
  } catch (e) {
    failure = e instanceof ApiError && e.status === 401 ? 'Administrator sign-in required to view the audit history.' : 'Could not load the audit history.';
  }
  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Audit history</h1>
        <p className="text-sm text-gray-500">Every sign-in and every change, newest first. Times are Asia/Kolkata. This log is read-only.</p>
      </div>
      {failure ? <p className="text-sm text-red-700 bg-red-50 rounded-lg p-3">{failure}</p> : (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-x-auto">
          <table className="w-full text-xs">
            <thead><tr className="text-left text-gray-500 border-b border-gray-100">
              {['When (IST)', 'Administrator', 'Action', 'Module', 'Record', 'Result', 'IP', 'Change'].map((h) => <th key={h} className="px-3 py-2.5 font-medium">{h}</th>)}
            </tr></thead>
            <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
              {rows.length === 0 && <tr><td colSpan={8} className="px-3 py-8 text-center text-gray-400">No entries yet</td></tr>}
              {rows.map((r) => (
                <tr key={r.id} className="align-top">
                  <td className="px-3 py-2 whitespace-nowrap font-mono">{r.created_at_ist}</td>
                  <td className="px-3 py-2">{r.username ?? '—'}</td>
                  <td className="px-3 py-2 font-medium">{r.action}</td>
                  <td className="px-3 py-2">{r.module ?? '—'}</td>
                  <td className="px-3 py-2 font-mono text-[10px] max-w-[9rem] truncate" title={r.record_id ?? ''}>{r.record_id ?? '—'}</td>
                  <td className="px-3 py-2"><span className={r.success ? 'text-emerald-700' : 'text-red-700'}>{r.success ? 'Success' : 'Failed'}{r.http_status ? ` (${r.http_status})` : ''}</span></td>
                  <td className="px-3 py-2 font-mono">{r.ip_address ?? '—'}</td>
                  <td className="px-3 py-2 max-w-md">
                    {(r.old_data || r.new_data) ? (
                      <details><summary className="cursor-pointer text-[#176B4A]">Details</summary>
                        {r.old_data && <pre className="whitespace-pre-wrap break-all mt-1 text-gray-500">before: {r.old_data}</pre>}
                        {r.new_data && <pre className="whitespace-pre-wrap break-all mt-1">after: {r.new_data}</pre>}
                      </details>) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
