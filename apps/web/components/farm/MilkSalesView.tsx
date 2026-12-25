'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { Badge, Btn, Card, Empty, ErrorNote, Field, Input, Modal, PageHeader, Select, Stat, Table, Tabs, Textarea, inr, num, rows } from './farm-ui';

type Tab = 'sales' | 'customers';
const todayStr = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const fv = (e: React.FormEvent<HTMLFormElement>) => Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string, string>;

export function MilkSalesView() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('sales');
  const [date, setDate] = useState(todayStr());
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<null | { kind: 'sale' | 'customer' | 'receipt'; data?: any }>(null);

  const { data: av } = useQuery({ queryKey: ['sales', 'avail', date], queryFn: () => api.get<any>(`/api/v1/sales/availability?date=${date}`) });
  const { data: salesRes } = useQuery({ queryKey: ['sales', 'list'], queryFn: () => api.get<any>('/api/v1/sales') });
  const { data: custRes } = useQuery({ queryKey: ['sales', 'customers'], queryFn: () => api.get<any>('/api/v1/sales/customers') });
  const a = av?.data;
  const sales = rows(salesRes);
  const customers = rows(custRes);
  const outstanding = customers.reduce((s: number, c: any) => s + Number(c.outstanding ?? 0), 0);

  async function call(fn: () => Promise<unknown>) {
    setError(null);
    try { await fn(); await qc.invalidateQueries({ queryKey: ['sales'] }); setModal(null); } catch (e: any) { setError(e.message || 'Request failed'); }
  }

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
      <PageHeader title="Milk Sales" subtitle="Dispatch to customers and track receipts. Milk under veterinary withholding cannot be sold."
        actions={<><Btn variant="ghost" onClick={() => setModal({ kind: 'customer' })}>Add customer</Btn><Btn onClick={() => setModal({ kind: 'sale' })}>Record sale</Btn></>} />

      <div className="flex items-center gap-2"><span className="text-sm text-gray-500">Availability for</span><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-auto" /></div>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Stat label="Produced (net of rejected)" value={`${num(a?.produced_litres)} L`} />
        <Stat label="Withheld (vet)" value={`${num(a?.withheld_litres)} L`} tone={a?.withheld_litres ? 'bad' : undefined} />
        <Stat label="Saleable" value={`${num(a?.saleable_litres)} L`} />
        <Stat label="Sold" value={`${num(a?.sold_litres)} L`} />
        <Stat label="Available to sell" value={`${num(a?.available_litres)} L`} tone="good" />
      </div>
      <ErrorNote error={error} />

      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'sales', label: 'Sales' }, { id: 'customers', label: `Customers · ${inr(outstanding)} outstanding` }]} />

      {tab === 'sales' && (
        <Card>
          {sales.length === 0 ? <Empty message="No sales recorded yet." /> : (
            <Table head={['Date', 'Customer', 'Litres', 'Rate', 'Total', 'Received', 'Outstanding', '']}>
              {sales.map((s: any) => (
                <tr key={s.id} className={s.status === 'cancelled' ? 'opacity-50' : ''}>
                  <td className="px-4 py-3">{s.sale_date}<span className="text-xs text-gray-400 ml-1">{s.session}</span></td><td className="px-4 py-3">{s.customer_name}</td>
                  <td className="px-4 py-3">{num(s.quantity_litres)}</td><td className="px-4 py-3">{inr(s.rate_per_litre)}</td><td className="px-4 py-3">{inr(s.total_amount)}</td>
                  <td className="px-4 py-3">{inr(s.received)}</td>
                  <td className="px-4 py-3">{s.status === 'cancelled' ? <Badge tone="red">cancelled</Badge> : s.outstanding > 0.005 ? <span className="text-amber-600 font-medium">{inr(s.outstanding)}</span> : <Badge tone="green">paid</Badge>}</td>
                  <td className="px-4 py-3 text-right space-x-2">
                    {s.status !== 'cancelled' && s.outstanding > 0.005 && <Btn variant="ghost" onClick={() => setModal({ kind: 'receipt', data: s })}>Receive payment</Btn>}
                    {s.status !== 'cancelled' && Number(s.received) === 0 && <Btn variant="ghost" onClick={() => call(() => api.patch(`/api/v1/sales/${s.id}/cancel`, {}))}>Cancel</Btn>}
                  </td>
                </tr>))}
            </Table>)}
        </Card>)}

      {tab === 'customers' && (
        <Card>
          {customers.length === 0 ? <Empty message="No customers yet." /> : (
            <Table head={['Customer', 'Phone', 'Billed', 'Received', 'Outstanding']}>
              {customers.map((c: any) => (
                <tr key={c.id}><td className="px-4 py-3 font-medium">{c.name}</td><td className="px-4 py-3">{c.phone ?? '—'}</td>
                  <td className="px-4 py-3">{inr(c.billed)}</td><td className="px-4 py-3">{inr(c.received)}</td>
                  <td className="px-4 py-3">{c.outstanding > 0.005 ? <span className="text-amber-600 font-medium">{inr(c.outstanding)}</span> : '—'}</td></tr>))}
            </Table>)}
        </Card>)}

      {modal?.kind === 'customer' && (
        <Modal title="Add customer" onClose={() => setModal(null)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const f = fv(e); call(() => api.post('/api/v1/sales/customers', { name: f.name, phone: f.phone || undefined, address: f.address || undefined })); }}>
            <Field label="Name"><Input name="name" required /></Field><Field label="Phone"><Input name="phone" /></Field><Field label="Address"><Textarea name="address" rows={2} /></Field>
            <ErrorNote error={error} /><div className="flex justify-end gap-2"><Btn type="button" variant="ghost" onClick={() => setModal(null)}>Cancel</Btn><Btn type="submit">Save</Btn></div>
          </form>
        </Modal>)}

      {modal?.kind === 'sale' && (
        <Modal title="Record milk sale" onClose={() => setModal(null)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const f = fv(e); call(() => api.post('/api/v1/sales', { customer_id: f.customer_id, sale_date: f.sale_date, session: f.session, quantity_litres: Number(f.qty), rate_per_litre: Number(f.rate) })); }}>
            <Field label="Customer"><Select name="customer_id" required>{customers.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Date"><Input name="sale_date" type="date" defaultValue={date} required /></Field>
              <Field label="Session"><Select name="session"><option>morning</option><option>evening</option><option>other</option></Select></Field>
              <Field label="Litres"><Input name="qty" type="number" step="any" min="0" required /></Field>
              <Field label="Rate per litre (₹)"><Input name="rate" type="number" step="any" min="0" required /></Field>
            </div>
            <p className="text-xs text-gray-500">The server rejects a sale larger than the milk available to sell on that date.</p>
            <ErrorNote error={error} /><div className="flex justify-end gap-2"><Btn type="button" variant="ghost" onClick={() => setModal(null)}>Cancel</Btn><Btn type="submit">Record sale</Btn></div>
          </form>
        </Modal>)}

      {modal?.kind === 'receipt' && (
        <Modal title={`Receive payment — ${modal.data.customer_name}`} onClose={() => setModal(null)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const f = fv(e); call(() => api.post(`/api/v1/sales/${modal.data.id}/receipts`, { amount: Number(f.amount), method: f.method, received_date: f.date })); }}>
            <p className="text-sm text-gray-500">Outstanding: {inr(modal.data.outstanding)}</p>
            <Field label="Amount (₹)"><Input name="amount" type="number" step="any" min="0" max={modal.data.outstanding} required /></Field>
            <Field label="Method"><Select name="method"><option>cash</option><option>bank</option><option>upi</option><option>other</option></Select></Field>
            <Field label="Date"><Input name="date" type="date" defaultValue={todayStr()} /></Field>
            <ErrorNote error={error} /><div className="flex justify-end gap-2"><Btn type="button" variant="ghost" onClick={() => setModal(null)}>Cancel</Btn><Btn type="submit">Save receipt</Btn></div>
          </form>
        </Modal>)}
    </div>
  );
}
