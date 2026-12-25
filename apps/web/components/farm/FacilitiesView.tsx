'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { Badge, Btn, Card, Empty, ErrorNote, Field, Input, Modal, PageHeader, Select, Stat, Table, Textarea, inr, rows } from './farm-ui';

const todayStr = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const fv = (e: React.FormEvent<HTMLFormElement>) => Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string, string>;

export function FacilitiesView() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { data: logsRes } = useQuery({ queryKey: ['facilities', 'list'], queryFn: () => api.get<any>('/api/v1/facilities') });
  const { data: sumRes } = useQuery({ queryKey: ['facilities', 'summary'], queryFn: () => api.get<any>('/api/v1/facilities/summary') });
  const logs = rows(logsRes);
  const s = sumRes?.data;

  async function call(fn: () => Promise<unknown>, close = true) {
    setError(null);
    try { await fn(); await qc.invalidateQueries({ queryKey: ['facilities'] }); if (close) setOpen(false); } catch (e: any) { setError(e.message || 'Request failed'); }
  }

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
      <PageHeader title="Water & Facilities" subtitle="Water checks, trough cleaning, supply issues, maintenance and repairs." actions={<Btn onClick={() => setOpen(true)}>Add log</Btn>} />
      <div className="grid grid-cols-3 gap-3">
        <Stat label="Open issues & repairs" value={s?.open_issues ?? 0} tone={s?.open_issues ? 'warn' : 'good'} />
        <Stat label="Water checks today" value={s?.checks_today ?? 0} tone={s?.checks_today ? 'good' : 'warn'} />
        <Stat label="Cost this month" value={inr(s?.month_cost)} />
      </div>
      <ErrorNote error={error} />
      <Card>
        {logs.length === 0 ? <Empty message="No facility logs yet." /> : (
          <Table head={['Date', 'Type', 'Location', 'Description', 'Cost', 'Status', '']}>
            {logs.map((l: any) => (
              <tr key={l.id}><td className="px-4 py-3">{l.log_date}</td><td className="px-4 py-3">{l.log_type}</td><td className="px-4 py-3">{l.location ?? '—'}</td>
                <td className="px-4 py-3">{l.description}</td><td className="px-4 py-3">{l.cost ? inr(l.cost) : '—'}</td>
                <td className="px-4 py-3"><Badge tone={l.status === 'resolved' ? 'green' : l.status === 'ongoing' ? 'blue' : 'amber'}>{l.status}</Badge></td>
                <td className="px-4 py-3 text-right">{l.status !== 'resolved' && <Btn variant="ghost" onClick={() => call(() => api.patch(`/api/v1/facilities/${l.id}`, { status: 'resolved' }), false)}>Mark resolved</Btn>}</td></tr>))}
          </Table>)}
      </Card>
      {open && (
        <Modal title="Add facility log" onClose={() => setOpen(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const f = fv(e); call(() => api.post('/api/v1/facilities', { log_date: f.date, log_type: f.type, location: f.location || undefined, description: f.description, status: f.status, cost: f.cost ? Number(f.cost) : undefined })); }}>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Date"><Input name="date" type="date" defaultValue={todayStr()} required /></Field>
              <Field label="Type"><Select name="type">{['check', 'cleaning', 'maintenance', 'issue', 'repair'].map((t) => <option key={t}>{t}</option>)}</Select></Field>
              <Field label="Location"><Input name="location" placeholder="e.g. Shed A trough" /></Field>
              <Field label="Status"><Select name="status"><option>open</option><option>ongoing</option><option>resolved</option></Select></Field>
            </div>
            <Field label="Description"><Textarea name="description" rows={3} required /></Field>
            <Field label="Cost (₹)"><Input name="cost" type="number" step="any" min="0" /></Field>
            <ErrorNote error={error} /><div className="flex justify-end gap-2"><Btn type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Btn><Btn type="submit">Save</Btn></div>
          </form>
        </Modal>)}
    </div>
  );
}
