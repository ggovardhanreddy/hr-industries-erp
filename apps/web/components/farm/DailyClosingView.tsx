'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, XCircle, Info } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Badge, Btn, Card, ErrorNote, Field, Input, Modal, PageHeader, Textarea } from './farm-ui';

const todayStr = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

export function DailyClosingView() {
  const qc = useQueryClient();
  const [date, setDate] = useState(todayStr());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<null | 'override' | 'reopen'>(null);
  const [text, setText] = useState('');

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['closing', date],
    queryFn: () => api.get<any>(`/api/v1/closing/${date}`),
  });
  const info = data?.data;
  const record = info?.record;
  const checks: any[] = info?.checks ?? [];
  const closed = record?.status === 'closed';

  async function act(path: string, body: unknown) {
    setBusy(true); setError(null);
    try {
      await api.post(`/api/v1/closing/${date}/${path}`, body);
      setDialog(null); setText('');
      await qc.invalidateQueries({ queryKey: ['closing', date] });
    } catch (e: any) {
      setError(e.message || 'Request failed');
    } finally { setBusy(false); }
  }

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-4xl mx-auto">
      <PageHeader title="Daily Farm Closing" subtitle="Every line is checked against real records. Missing data is reported, never filled in."
        actions={<>
          <Input type="date" value={date} max={todayStr()} onChange={(e) => setDate(e.target.value)} className="w-auto" />
          <Btn variant="ghost" onClick={() => refetch()}>Refresh</Btn>
        </>} />

      <div className="flex items-center gap-2">
        <span className="text-sm text-gray-500">Status:</span>
        <Badge tone={closed ? 'green' : record?.status === 'reopened' ? 'amber' : 'blue'}>{record?.status ?? '…'}</Badge>
        {closed && <span className="text-xs text-gray-400">Closed {record?.closed_at?.slice(0, 16).replace('T', ' ')}</span>}
        {record?.status === 'reopened' && record?.reopened_reason && <span className="text-xs text-amber-600">Reopened: {record.reopened_reason}</span>}
      </div>

      <ErrorNote error={error} />

      <Card>
        {isLoading ? <p className="p-6 text-sm text-gray-400">Checking records…</p> : (
          <ul className="divide-y divide-gray-50 dark:divide-gray-800">
            {checks.map((k) => (
              <li key={k.key} className="p-4 flex items-start gap-3">
                {k.ok ? <CheckCircle2 className="w-5 h-5 text-[#176B4A] mt-0.5" /> : k.blocking ? <XCircle className="w-5 h-5 text-red-500 mt-0.5" /> : <Info className="w-5 h-5 text-amber-500 mt-0.5" />}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 dark:text-white">{k.label}{!k.blocking && <span className="ml-2 text-xs text-gray-400">(informational)</span>}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{k.detail}</p>
                  {k.missing.length > 0 && (
                    <ul className="mt-2 space-y-0.5">
                      {k.missing.slice(0, 8).map((m: string, i: number) => <li key={i} className="text-xs text-red-600">• {m}</li>)}
                      {k.missing.length > 8 && <li className="text-xs text-gray-400">…and {k.missing.length - 8} more</li>}
                    </ul>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="flex flex-wrap gap-2">
        {!closed && <Btn variant="ghost" disabled={busy} onClick={() => act('review', {})}>Mark reviewed</Btn>}
        {!closed && info?.can_close && <Btn disabled={busy} onClick={() => act('close', {})}>Close day</Btn>}
        {!closed && info && !info.can_close && <Btn variant="danger" disabled={busy} onClick={() => setDialog('override')}>Close with override…</Btn>}
        {closed && <Btn variant="ghost" disabled={busy} onClick={() => setDialog('reopen')}>Reopen day…</Btn>}
      </div>
      {!closed && info && !info.can_close && <p className="text-xs text-gray-500">Enter the missing records first. Closing with an override records your reason in the audit trail.</p>}

      {dialog && (
        <Modal title={dialog === 'override' ? 'Close with missing information' : 'Reopen closed day'} onClose={() => setDialog(null)}>
          <Field label={dialog === 'override' ? 'Reason for closing with missing records (required)' : 'Reason for reopening (required)'}>
            <Textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} />
          </Field>
          <ErrorNote error={error} />
          <div className="flex justify-end gap-2">
            <Btn variant="ghost" onClick={() => setDialog(null)}>Cancel</Btn>
            <Btn disabled={busy || text.trim().length < 3} onClick={() => act(dialog === 'override' ? 'close' : 'reopen', dialog === 'override' ? { override_reason: text.trim() } : { reason: text.trim() })}>Confirm</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}
