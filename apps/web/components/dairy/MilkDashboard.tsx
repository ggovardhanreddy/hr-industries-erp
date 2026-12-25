'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { RecordMilkModal } from '@/components/dairy/RecordMilkModal';
import { PageHeader, Card, Stat, Btn, Select, Table, Empty, ErrorNote, num, rows } from '@/components/farm/farm-ui';

export function MilkDashboard() {
  const [cowId, setCowId] = useState('');
  const [showModal, setShowModal] = useState(false);

  const today = useQuery({
    queryKey: ['today-milk'],
    queryFn: () => api.get<any>('/api/v1/dairy/milk/today'),
  });
  const summary = useQuery({
    queryKey: ['milk-summary'],
    queryFn: () => api.get<any>('/api/v1/dairy/milk/summary'),
  });
  const cows = useQuery({
    queryKey: ['milk-cows'],
    queryFn: () => api.get<any>('/api/v1/dairy/cows'),
  });

  const t = (today.data as any)?.data ?? {};
  const list = rows<any>(summary.data);
  const cowList = rows<any>(cows.data);
  const selected = cowList.find((c: any) => c.id === cowId);
  const cowLabel = (c: any) => c.name ?? c.tag_number ?? c.ear_tag ?? c.id;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Milk Production"
        subtitle="Daily collection, rejected milk and 30-day trend"
        actions={
          <div className="flex items-center gap-2">
            <Select value={cowId} onChange={(e) => setCowId(e.target.value)}>
              <option value="">Select cow…</option>
              {cowList.map((c: any) => (
                <option key={c.id} value={c.id}>{cowLabel(c)}</option>
              ))}
            </Select>
            <Btn disabled={!selected} onClick={() => setShowModal(true)}>Record milk</Btn>
          </div>
        }
      />

      <ErrorNote error={today.error || summary.error ? 'Could not load milk data' : null} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Stat label="Cows milked today" value={num(t.cows_milked, 0)} />
        <Stat label="Morning (L)" value={num(t.morning_total)} />
        <Stat label="Evening (L)" value={num(t.evening_total)} />
        <Stat label="Total today (L)" value={num(t.total_milk)} tone="good" />
        <Stat label="Rejected (L)" value={num(t.rejected_total)} tone={Number(t.rejected_total) > 0 ? 'warn' : undefined} />
      </div>

      <Card title="Last 30 days">
        {list.length === 0 ? (
          <Empty message="No milk records yet" />
        ) : (
          <Table head={['Date', 'Cows', 'Total (L)', 'Rejected (L)', 'Avg fat %', 'Avg SNF %']}>
            {list.map((r: any) => (
              <tr key={r.collection_date}>
                <td className="px-3 py-2">{r.collection_date}</td>
                <td className="px-3 py-2">{num(r.cows_milked, 0)}</td>
                <td className="px-3 py-2">{num(r.total_milk)}</td>
                <td className="px-3 py-2">{num(r.rejected_qty)}</td>
                <td className="px-3 py-2">{num(r.avg_fat, 2)}</td>
                <td className="px-3 py-2">{num(r.avg_snf, 2)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      {showModal && selected && (
        <RecordMilkModal
          cowId={selected.id}
          cowName={cowLabel(selected)}
          onClose={() => {
            setShowModal(false);
            today.refetch();
            summary.refetch();
          }}
        />
      )}
    </div>
  );
}
