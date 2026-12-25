'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { api } from '@/lib/api/client';
import { Badge, Card, Empty, PageHeader, Stat, Table } from './farm-ui';

const label: Record<string, string> = { heat: 'Heat', insemination: 'Insemination', pregnancy_check: 'Pregnancy check', calving: 'Calving', abortion: 'Abortion' };

export function BreedingView() {
  const { data, isLoading } = useQuery({ queryKey: ['breeding', 'overview'], queryFn: () => api.get<any>('/api/v1/breeding/overview') });
  const d = data?.data;
  const expecting: any[] = d?.expecting ?? [];
  const recent: any[] = d?.recent_events ?? [];
  const counts = d?.last_90_days ?? {};

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
      <PageHeader title="Breeding & Calving" subtitle="Herd-wide view from recorded breeding events. Record new events on each cow's Breeding tab." />
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Stat label="Expecting" value={expecting.length} />
        <Stat label="Due in 30 days" value={d?.due_30_days?.length ?? 0} tone={d?.due_30_days?.length ? 'warn' : undefined} />
        <Stat label="Past expected date" value={d?.overdue?.length ?? 0} tone={d?.overdue?.length ? 'bad' : 'good'} />
        <Stat label="Inseminations (90 d)" value={counts.insemination ?? 0} />
        <Stat label="Calvings (90 d)" value={counts.calving ?? 0} />
      </div>

      <Card title="Expected calvings">
        {isLoading ? <p className="p-6 text-sm text-gray-400">Loading…</p> : expecting.length === 0 ? <Empty message="No cows with an expected calving date." /> : (
          <Table head={['Cow', 'Tag', 'Last event', 'Expected calving', 'Days']}>
            {expecting.map((r) => (
              <tr key={r.cow_id}>
                <td className="px-4 py-3 font-medium"><Link className="text-[#176B4A] hover:underline" href={`/dairy/cows/${r.cow_id}`}>{r.cow_label}</Link></td>
                <td className="px-4 py-3">{r.ear_tag ?? '—'}</td><td className="px-4 py-3">{label[r.event_type] ?? r.event_type} · {r.event_date}</td>
                <td className="px-4 py-3">{r.expected_calving}</td>
                <td className="px-4 py-3">{r.days_to_calving < 0 ? <Badge tone="red">{Math.abs(r.days_to_calving)} d overdue</Badge> : r.days_to_calving <= 30 ? <Badge tone="amber">in {r.days_to_calving} d</Badge> : <Badge>in {r.days_to_calving} d</Badge>}</td>
              </tr>))}
          </Table>)}
      </Card>

      <Card title="Recent breeding events">
        {recent.length === 0 ? <Empty message="No breeding events recorded." /> : (
          <Table head={['Date', 'Cow', 'Event', 'Bull / outcome', 'Notes']}>
            {recent.map((r) => (
              <tr key={r.id}><td className="px-4 py-3">{r.event_date}</td>
                <td className="px-4 py-3"><Link className="text-[#176B4A] hover:underline" href={`/dairy/cows/${r.cow_id}`}>{r.cow_label}</Link></td>
                <td className="px-4 py-3">{label[r.event_type] ?? r.event_type}</td><td className="px-4 py-3">{r.bull_name ?? r.outcome ?? '—'}</td><td className="px-4 py-3 text-gray-500">{r.notes ?? ''}</td></tr>))}
          </Table>)}
      </Card>
    </div>
  );
}
