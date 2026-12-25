'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { Badge, Btn, Card, Empty, ErrorNote, PageHeader, Table, num, rows } from './farm-ui';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://hrgroups-api.govardhan-reddy-g-94.workers.dev';

function token(): string | null {
  const m = document.cookie.match(/hrg_session=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

export function BackupsView() {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { data } = useQuery({ queryKey: ['backups'], queryFn: () => api.get<any>('/api/v1/backups') });
  const list = rows<any>(data);

  async function run() {
    setBusy(true); setError(null); setMsg(null);
    try {
      const r: any = await api.post('/api/v1/backups', {});
      setMsg(`Backup verified: ${r.data.tables} tables, ${r.data.rows} rows.`);
    } catch (e: any) { setError(e.message || 'Backup failed'); }
    setBusy(false);
    qc.invalidateQueries({ queryKey: ['backups'] });
  }

  async function download(id: string) {
    setError(null);
    const res = await fetch(`${API_URL}/api/v1/backups/${id}/download`, { headers: { Authorization: `Bearer ${token()}` } });
    if (!res.ok) { setError('Download failed'); return; }
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement('a'); a.href = url; a.download = `hr-farms-backup-${id}.json`; a.click(); URL.revokeObjectURL(url);
  }

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-4xl mx-auto">
      <PageHeader title="Backups" subtitle="JSON snapshot of all company data, stored privately in R2. A backup counts as successful only after it is read back and the row counts match."
        actions={<Btn disabled={busy} onClick={run}>{busy ? 'Backing up…' : 'Back up now'}</Btn>} />
      <ErrorNote error={error} />
      {msg && <p className="text-sm text-[#176B4A] bg-green-50 border border-green-100 rounded-lg px-3 py-2">{msg}</p>}
      <Card title="Backup history">
        {list.length === 0 ? <Empty message="No backups yet." /> : (
          <Table head={['When', 'Status', 'Tables', 'Rows', 'Size', '']}>
            {list.map((b) => (
              <tr key={b.id}>
                <td className="px-4 py-3">{b.created_at}</td>
                <td className="px-4 py-3"><Badge tone={b.status === 'verified' ? 'green' : b.status === 'failed' ? 'red' : 'amber'}>{b.status}</Badge>{b.error && <span className="ml-2 text-xs text-red-600">{b.error}</span>}</td>
                <td className="px-4 py-3">{Object.keys(b.tables ?? {}).length}</td>
                <td className="px-4 py-3">{num(Object.values<number>(b.tables ?? {}).reduce((a, c) => a + c, 0), 0)}</td>
                <td className="px-4 py-3">{num(b.bytes / 1024, 0)} KB</td>
                <td className="px-4 py-3 text-right">{b.status === 'verified' && <Btn variant="ghost" onClick={() => download(b.id)}>Download</Btn>}</td>
              </tr>))}
          </Table>)}
      </Card>
      <p className="text-xs text-gray-500">Restoring is not automatic because it overwrites live data. Download a snapshot and have an administrator apply it, or use Cloudflare D1 Time Travel for point-in-time restore. A restore has not been tested yet.</p>
    </div>
  );
}
