'use client';

import { RemoveRecordButton } from '@/components/shared/RemoveRecordButton';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { Badge, Btn, Card, Empty, ErrorNote, Field, Input, Modal, PageHeader, Select, Stat, Table, Tabs, Textarea, inr, num, rows } from './farm-ui';

type Tab = 'suggestions' | 'requests' | 'orders' | 'suppliers' | 'quotations';
const CATS = ['medicine', 'feed', 'cleaning_material', 'veterinary', 'equipment', 'tools', 'spare_parts', 'other'];
const tone = (s: string) => (['approved', 'received'].includes(s) ? 'green' : ['rejected', 'cancelled'].includes(s) ? 'red' : ['ordered', 'partially_received'].includes(s) ? 'blue' : 'amber') as any;

export function PurchasingView() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('suggestions');
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<null | { kind: 'request' | 'supplier' | 'quotation' | 'order' | 'receive'; data?: any }>(null);

  const q = (key: string, path: string) => useQuery({ queryKey: ['purchasing', key], queryFn: () => api.get<any>(path) });
  const suggestions = rows(q('suggestions', '/api/v1/purchasing/suggestions').data);
  const requests = rows(q('requests', '/api/v1/purchasing/requests').data);
  const orders = rows(q('orders', '/api/v1/purchasing/orders').data);
  const suppliers = rows(q('suppliers', '/api/v1/purchasing/suppliers').data);
  const quotes = rows(q('quotations', '/api/v1/purchasing/quotations').data);
  const refresh = () => qc.invalidateQueries({ queryKey: ['purchasing'] });

  async function call(fn: () => Promise<unknown>) {
    setError(null);
    try { await fn(); await refresh(); setModal(null); } catch (e: any) { setError(e.message || 'Request failed'); }
  }

  const outstanding = suppliers.reduce((s: number, x: any) => s + Number(x.outstanding ?? 0), 0);

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
      <PageHeader title="Purchasing & Suppliers" subtitle="Requests, approvals, orders and goods receipt. Stock only increases when goods are received."
        actions={<>
          <Btn variant="ghost" onClick={() => setModal({ kind: 'supplier' })}>Add supplier</Btn>
          <Btn variant="ghost" onClick={() => setModal({ kind: 'quotation' })}>Add quotation</Btn>
          <Btn onClick={() => setModal({ kind: 'request' })}>New request</Btn>
        </>} />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="Items to reorder" value={suggestions.length} tone={suggestions.length ? 'warn' : 'good'} />
        <Stat label="Requests awaiting approval" value={requests.filter((r: any) => r.status === 'pending').length} />
        <Stat label="Orders open" value={orders.filter((o: any) => ['pending_approval', 'approved', 'partially_received'].includes(o.status)).length} />
        <Stat label="Supplier outstanding" value={inr(outstanding)} tone={outstanding ? 'warn' : 'good'} />
      </div>

      <ErrorNote error={error} />
      <Tabs value={tab} onChange={setTab} tabs={[
        { id: 'suggestions', label: 'Suggested purchases' }, { id: 'requests', label: 'Requests' }, { id: 'orders', label: 'Purchase orders' },
        { id: 'suppliers', label: 'Suppliers' }, { id: 'quotations', label: 'Quotations' }]} />

      {tab === 'suggestions' && (
        <Card title="Below reorder level">
          <p className="px-4 pt-3 text-xs text-gray-500">Suggested = target − stock − quantity already on approved orders. Target is 2 × reorder level. Pending orders are not counted as stock.</p>
          {suggestions.length === 0 ? <Empty message="Nothing is below its reorder level." /> : (
            <Table head={['Item', 'Category', 'In stock', 'Reorder at', 'On order', 'Suggested', '']}>
              {suggestions.map((s: any) => (
                <tr key={`${s.category}-${s.item_id}`}>
                  <td className="px-4 py-3 font-medium">{s.item_name}</td><td className="px-4 py-3">{s.category}</td>
                  <td className="px-4 py-3">{num(s.current_stock)} {s.unit}</td><td className="px-4 py-3">{num(s.reorder_level)}</td>
                  <td className="px-4 py-3">{num(s.incoming_on_order)}</td><td className="px-4 py-3 font-semibold">{num(s.suggested_qty)} {s.unit}</td>
                  <td className="px-4 py-3 text-right">{s.open_requests > 0 ? <Badge tone="blue">request open</Badge> :
                    <Btn variant="ghost" onClick={() => setModal({ kind: 'request', data: s })}>Request</Btn>}</td>
                </tr>))}
            </Table>)}
        </Card>)}

      {tab === 'requests' && (
        <Card title="Purchase requests">
          {requests.length === 0 ? <Empty message="No purchase requests yet." /> : (
            <Table head={['No.', 'Item', 'Qty', 'Priority', 'Status', '']}>
              {requests.map((r: any) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-mono text-xs">{r.pr_number}</td><td className="px-4 py-3">{r.item_name}<span className="text-xs text-gray-400 ml-1">{r.category}</span></td>
                  <td className="px-4 py-3">{num(r.quantity_required)} {r.unit}</td><td className="px-4 py-3">{r.priority}</td>
                  <td className="px-4 py-3"><Badge tone={tone(r.status)}>{r.status}</Badge></td>
                  <td className="px-4 py-3 text-right space-x-2">
                    {r.status === 'pending' && <>
                      <Btn onClick={() => call(() => api.patch(`/api/v1/purchasing/requests/${r.id}/approve`, {}))}>Approve</Btn>
                      <Btn variant="ghost" onClick={() => call(() => api.patch(`/api/v1/purchasing/requests/${r.id}/reject`, {}))}>Reject</Btn></>}
                    {r.status === 'approved' && <Btn variant="ghost" onClick={() => setModal({ kind: 'order', data: r })}>Create order</Btn>}
                  </td>
                </tr>))}
            </Table>)}
        </Card>)}

      {tab === 'orders' && (
        <Card title="Purchase orders" actions={<Btn variant="ghost" onClick={() => setModal({ kind: 'order' })}>New order</Btn>}>
          {orders.length === 0 ? <Empty message="No purchase orders yet." /> : (
            <Table head={['PO', 'Supplier', 'Date', 'Total', 'Status', '']}>
              {orders.map((o: any) => (
                <tr key={o.id}>
                  <td className="px-4 py-3 font-mono text-xs">{o.po_number}</td><td className="px-4 py-3">{o.supplier_name}</td>
                  <td className="px-4 py-3">{o.order_date}</td><td className="px-4 py-3">{inr(o.subtotal)}</td>
                  <td className="px-4 py-3"><Badge tone={tone(o.status)}>{o.status.replace('_', ' ')}</Badge></td>
                  <td className="px-4 py-3 text-right space-x-2">
                    {o.status === 'pending_approval' && <>
                      <Btn onClick={() => call(() => api.patch(`/api/v1/purchasing/orders/${o.id}/approve`, {}))}>Approve</Btn>
                      <Btn variant="ghost" onClick={() => call(() => api.patch(`/api/v1/purchasing/orders/${o.id}/cancel`, {}))}>Cancel</Btn></>}
                    {['approved', 'partially_received'].includes(o.status) && <Btn onClick={() => setModal({ kind: 'receive', data: o })}>Receive goods</Btn>}
                  </td>
                </tr>))}
            </Table>)}
        </Card>)}

      {tab === 'suppliers' && (
        <Card title="Supplier directory">
          {suppliers.length === 0 ? <Empty message="No suppliers yet." /> : (
            <Table head={['Supplier', 'Phone', 'GST', 'Outstanding']}>
              {suppliers.map((s: any) => (
                <tr key={s.id}><td className="px-4 py-3 font-medium">{s.name}</td><td className="px-4 py-3">{s.phone ?? '—'}</td>
                  <td className="px-4 py-3">{s.gst_number ?? '—'}</td><td className="px-4 py-3">{inr(s.outstanding)}</td><td className="px-3 py-3"><RemoveRecordButton kind="suppliers" id={s.id} label={String(s.name)} mode="archive" /></td>
</tr>))}
            </Table>)}
        </Card>)}

      {tab === 'quotations' && (
        <Card title="Supplier quotations">
          {quotes.length === 0 ? <Empty message="No quotations recorded." /> : (
            <Table head={['Supplier', 'Item', 'Qty', 'Unit price', 'Valid until']}>
              {quotes.map((x: any) => (
                <tr key={x.id}><td className="px-4 py-3">{x.supplier_name}</td><td className="px-4 py-3">{x.item_name}</td>
                  <td className="px-4 py-3">{num(x.quantity)} {x.unit}</td><td className="px-4 py-3">{inr(x.unit_price)}</td><td className="px-4 py-3">{x.valid_until ?? '—'}</td></tr>))}
            </Table>)}
        </Card>)}

      {modal?.kind === 'supplier' && <SupplierModal onClose={() => setModal(null)} onSave={(b: any) => call(() => api.post('/api/v1/purchasing/suppliers', b))} error={error} />}
      {modal?.kind === 'request' && <RequestModal seed={modal.data} onClose={() => setModal(null)} onSave={(b: any) => call(() => api.post('/api/v1/purchasing/requests', b))} error={error} />}
      {modal?.kind === 'quotation' && <QuotationModal suppliers={suppliers} onClose={() => setModal(null)} onSave={(b: any) => call(() => api.post('/api/v1/purchasing/quotations', b))} error={error} />}
      {modal?.kind === 'order' && <OrderModal suppliers={suppliers} seed={modal.data} onClose={() => setModal(null)} onSave={(b: any) => call(() => api.post('/api/v1/purchasing/orders', b))} error={error} />}
      {modal?.kind === 'receive' && <ReceiveModal order={modal.data} onClose={() => setModal(null)} onSave={(b: any) => call(() => api.post(`/api/v1/purchasing/orders/${modal.data.id}/receive`, b))} error={error} />}
    </div>
  );
}

const fv = (e: React.FormEvent<HTMLFormElement>) => Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string, string>;

function SupplierModal({ onClose, onSave, error }: any) {
  return (
    <Modal title="Add supplier" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const f = fv(e); onSave({ name: f.name, phone: f.phone || undefined, gst_number: f.gst || undefined, address: f.address || undefined }); }}>
        <Field label="Name"><Input name="name" required /></Field>
        <Field label="Phone"><Input name="phone" /></Field>
        <Field label="GST number"><Input name="gst" /></Field>
        <Field label="Address"><Textarea name="address" rows={2} /></Field>
        <ErrorNote error={error} /><div className="flex justify-end gap-2"><Btn type="button" variant="ghost" onClick={onClose}>Cancel</Btn><Btn type="submit">Save</Btn></div>
      </form>
    </Modal>
  );
}

function RequestModal({ seed, onClose, onSave, error }: any) {
  return (
    <Modal title="New purchase request" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const f = fv(e); onSave({ category: f.category, item_id: seed?.item_id, item_name: f.item_name, quantity_required: Number(f.qty), unit: f.unit, priority: f.priority, notes: f.notes || undefined }); }}>
        <Field label="Category"><Select name="category" defaultValue={seed?.category ?? 'medicine'}>{CATS.map((c) => <option key={c}>{c}</option>)}</Select></Field>
        <Field label="Item"><Input name="item_name" defaultValue={seed?.item_name} required /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Quantity"><Input name="qty" type="number" step="any" min="0" defaultValue={seed?.suggested_qty || ''} required /></Field>
          <Field label="Unit"><Input name="unit" defaultValue={seed?.unit} required /></Field>
        </div>
        <Field label="Priority"><Select name="priority" defaultValue="normal">{['low', 'normal', 'high', 'urgent'].map((c) => <option key={c}>{c}</option>)}</Select></Field>
        <Field label="Notes"><Textarea name="notes" rows={2} /></Field>
        <ErrorNote error={error} /><div className="flex justify-end gap-2"><Btn type="button" variant="ghost" onClick={onClose}>Cancel</Btn><Btn type="submit">Submit for approval</Btn></div>
      </form>
    </Modal>
  );
}

function QuotationModal({ suppliers, onClose, onSave, error }: any) {
  return (
    <Modal title="Record supplier quotation" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const f = fv(e); onSave({ supplier_id: f.supplier_id, item_name: f.item_name, unit: f.unit, quantity: Number(f.qty), unit_price: Number(f.price), valid_until: f.valid || undefined }); }}>
        <Field label="Supplier"><Select name="supplier_id" required>{suppliers.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
        <Field label="Item"><Input name="item_name" required /></Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Qty"><Input name="qty" type="number" step="any" min="0" required /></Field>
          <Field label="Unit"><Input name="unit" required /></Field>
          <Field label="Unit price"><Input name="price" type="number" step="any" min="0" required /></Field>
        </div>
        <Field label="Valid until"><Input name="valid" type="date" /></Field>
        <ErrorNote error={error} /><div className="flex justify-end gap-2"><Btn type="button" variant="ghost" onClick={onClose}>Cancel</Btn><Btn type="submit">Save</Btn></div>
      </form>
    </Modal>
  );
}

function OrderModal({ suppliers, seed, onClose, onSave, error }: any) {
  const { data: meds } = useQuery({ queryKey: ['po-meds'], queryFn: () => api.get<any>('/api/v1/medicines/items') });
  const { data: feeds } = useQuery({ queryKey: ['po-feeds'], queryFn: () => api.get<any>('/api/v1/feed/items') });
  const items = [...rows(meds).map((m: any) => ({ ...m, cat: 'medicine' })), ...rows(feeds).map((m: any) => ({ ...m, cat: 'feed' }))];
  const [line, setLine] = useState({ ref: seed?.item_id ? `${seed.category}:${seed.item_id}` : '', qty: seed?.quantity_required ?? '', cost: '' });
  const picked = items.find((i: any) => `${i.cat}:${i.id}` === line.ref);
  return (
    <Modal title="New purchase order" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const f = fv(e);
        if (!picked) return;
        onSave({ supplier_id: f.supplier_id, expected_date: f.expected || undefined, lines: [{ purchase_request_id: seed?.id, category: picked.cat, item_id: picked.id, item_name: picked.name, unit: picked.unit, quantity: Number(line.qty), unit_cost: Number(line.cost) }] }); }}>
        <Field label="Supplier"><Select name="supplier_id" required>{suppliers.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
        <Field label="Item (medicine or feed stock item)">
          <Select value={line.ref} onChange={(e) => setLine({ ...line, ref: e.target.value })} required>
            <option value="">Select…</option>{items.map((i: any) => <option key={`${i.cat}:${i.id}`} value={`${i.cat}:${i.id}`}>{i.name} ({i.cat})</option>)}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={`Quantity${picked ? ` (${picked.unit})` : ''}`}><Input type="number" step="any" min="0" value={line.qty} onChange={(e) => setLine({ ...line, qty: e.target.value })} required /></Field>
          <Field label="Unit cost (₹)"><Input type="number" step="any" min="0" value={line.cost} onChange={(e) => setLine({ ...line, cost: e.target.value })} required /></Field>
        </div>
        <Field label="Expected delivery"><Input name="expected" type="date" /></Field>
        <p className="text-xs text-gray-500">The order goes for approval. It is not counted as stock until goods are received.</p>
        <ErrorNote error={error} /><div className="flex justify-end gap-2"><Btn type="button" variant="ghost" onClick={onClose}>Cancel</Btn><Btn type="submit" disabled={!picked}>Create order</Btn></div>
      </form>
    </Modal>
  );
}

function ReceiveModal({ order, onClose, onSave, error }: any) {
  const { data } = useQuery({ queryKey: ['po', order.id], queryFn: () => api.get<any>(`/api/v1/purchasing/orders/${order.id}`) });
  const lines: any[] = data?.data?.lines ?? [];
  const [vals, setVals] = useState<Record<string, { qty: string; batch: string; expiry: string }>>({});
  const set = (id: string, k: 'qty' | 'batch' | 'expiry', v: string) => setVals((s) => ({ ...s, [id]: { ...{ qty: '', batch: '', expiry: '' }, ...s[id], [k]: v } }));
  return (
    <Modal title={`Receive goods — ${order.po_number}`} onClose={onClose}>
      <div className="space-y-4">
        {lines.map((l) => {
          const out = l.quantity_ordered - l.quantity_received;
          return (
            <div key={l.id} className="border border-gray-100 dark:border-gray-800 rounded-lg p-3 space-y-2">
              <p className="text-sm font-medium">{l.item_name} <span className="text-xs text-gray-400">outstanding {num(out)} {l.unit}</span></p>
              <div className="grid grid-cols-3 gap-2">
                <Input type="number" step="any" min="0" max={out} placeholder="Qty received" value={vals[l.id]?.qty ?? ''} onChange={(e) => set(l.id, 'qty', e.target.value)} />
                <Input placeholder="Batch no." value={vals[l.id]?.batch ?? ''} onChange={(e) => set(l.id, 'batch', e.target.value)} />
                <Input type="date" title="Expiry (required for medicine)" value={vals[l.id]?.expiry ?? ''} onChange={(e) => set(l.id, 'expiry', e.target.value)} />
              </div>
            </div>);
        })}
        <ErrorNote error={error} />
        <div className="flex justify-end gap-2">
          <Btn variant="ghost" onClick={onClose}>Cancel</Btn>
          <Btn onClick={() => onSave({ lines: lines.filter((l) => Number(vals[l.id]?.qty) > 0).map((l) => ({ po_line_id: l.id, quantity: Number(vals[l.id].qty), batch_number: vals[l.id].batch || undefined, expiry_date: vals[l.id].expiry || undefined })) })}>Record receipt</Btn>
        </div>
      </div>
    </Modal>
  );
}
