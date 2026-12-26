'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { X, Pill, Pencil, Package, BookOpen, FileText, History, Maximize2 } from 'lucide-react';
import { api } from '@/lib/api/client';
import { AuthImage } from '@/components/shared/AuthImage';

const fmt = (n: number) => new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(n);
const NP = 'Not provided';
const show = (v: any) => (v === null || v === undefined || String(v).trim() === '' ? NP : String(v));
const body = (r: any) => (r && typeof r === 'object' && 'data' in r ? r.data : r);

export const STATUS_STYLE: Record<string, { label: string; cls: string }> = {
  healthy: { label: 'In stock', cls: 'bg-green-100 text-green-800' },
  low: { label: 'Low stock', cls: 'bg-orange-100 text-orange-800' },
  out_of_stock: { label: 'Out of stock', cls: 'bg-red-100 text-red-700' },
  expired: { label: 'Expired', cls: 'bg-red-100 text-red-700' },
  expiring: { label: 'Expiring soon', cls: 'bg-yellow-100 text-yellow-800' },
};

type Panel = 'info' | 'ledger' | 'prescriptions' | 'administrations';

export function MedicineDetailsDialog({ id, onClose, onEdit, onAddStock }: {
  id: string; onClose: () => void; onEdit: (item: any) => void; onAddStock: (item: any) => void;
}) {
  const [panel, setPanel] = useState<Panel>('info');
  const [fullImage, setFullImage] = useState(false);

  const itemQ = useQuery({ queryKey: ['medicine-detail', id], queryFn: () => api.get<any>(`/api/v1/medicines/items/${id}`), refetchInterval: 30000 });
  const sumQ = useQuery({ queryKey: ['medicine-summary-one', id], queryFn: () => api.get<any>(`/api/v1/medicines/items/${id}/summary`), refetchInterval: 30000 });
  const ledgerQ = useQuery({ queryKey: ['medicine-ledger', id], queryFn: () => api.get<any>(`/api/v1/medicines/items/${id}/ledger`), enabled: panel === 'ledger' || panel === 'administrations' });
  const rxQ = useQuery({ queryKey: ['medicines-prescriptions'], queryFn: () => api.get<any>('/api/v1/medicines/prescriptions'), enabled: panel === 'prescriptions' });

  const item = body(itemQ.data);
  const s = body(sumQ.data);
  const batches: any[] = item?.batches ?? [];
  const ledger: any[] = body(ledgerQ.data) ?? [];
  const rx: any[] = (body(rxQ.data) ?? []).filter((r: any) => (r.items ?? []).some((i: any) => i.medicine_id === id));
  const st = STATUS_STYLE[s?.status] ?? null;

  const Row = ({ k, v }: { k: string; v: any }) => (
    <div className="flex justify-between gap-4 py-1.5 border-b border-gray-50 dark:border-gray-800 text-sm">
      <span className="text-gray-500">{k}</span>
      <span className={`text-right ${show(v) === NP ? 'text-gray-400 italic' : 'text-gray-900 dark:text-white'}`}>{show(v)}</span>
    </div>
  );
  const Btn = ({ onClick, icon: I, children, tone = 'plain' }: any) => (
    <button onClick={onClick} className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium ${tone === 'primary' ? 'bg-[#176B4A] text-white hover:bg-green-800' : 'border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800'}`}>
      <I className="w-4 h-4" />{children}
    </button>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2"><Pill className="w-5 h-5 text-[#176B4A]" /><h2 className="text-lg font-semibold text-gray-900 dark:text-white">Medicine details</h2></div>
          <button onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"><X className="w-4 h-4" /></button>
        </div>

        {itemQ.isLoading || !item ? (
          <div className="p-10 text-center text-sm text-gray-400">{itemQ.isError ? 'Could not load this medicine.' : 'Loading…'}</div>
        ) : (
          <div className="p-5 space-y-5">
            <div className="flex gap-5 flex-col sm:flex-row">
              <button type="button" onClick={() => item.photo_url && setFullImage(true)} className="relative w-full sm:w-44 h-44 rounded-xl overflow-hidden bg-gray-100 dark:bg-gray-800 flex-shrink-0 group">
                <AuthImage src={item.photo_url} alt={item.name} className="w-full h-full object-cover"
                  fallback={<div className="w-full h-full flex flex-col items-center justify-center text-gray-400"><Pill className="w-10 h-10" /><span className="text-xs mt-1">No photo</span></div>} />
                {item.photo_url && <span className="absolute bottom-2 right-2 bg-black/60 text-white rounded p-1 opacity-0 group-hover:opacity-100"><Maximize2 className="w-3.5 h-3.5" /></span>}
              </button>
              <div className="flex-1 min-w-0">
                <h3 className="text-xl font-bold text-gray-900 dark:text-white">{item.name}</h3>
                <p className="text-sm text-gray-500">{[item.brand_name, item.generic_name].filter(Boolean).join(' · ') || NP}</p>
                <div className="flex flex-wrap gap-2 mt-2">
                  {st && <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${st.cls}`}>{st.label}</span>}
                  {(s?.expiring_batches ?? item.expiring_batches) > 0 && <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">Expiring soon</span>}
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700 capitalize">{show(item.category)}</span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700">{show(item.dosage_form)}</span>
                </div>
                {s && (
                  <div className="grid grid-cols-3 gap-3 mt-4">
                    {[['Available', s.available_stock], ['Reorder level', s.reorder_level], ['Physical', s.physical_stock]].map(([k, v]) => (
                      <div key={k as string} className="rounded-lg bg-gray-50 dark:bg-gray-800 p-3">
                        <p className="text-xs text-gray-500">{k}</p>
                        <p className="text-lg font-bold text-gray-900 dark:text-white">{fmt(Number(v ?? 0))} <span className="text-xs font-normal text-gray-400">{item.unit}</span></p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex gap-1 border-b border-gray-100 dark:border-gray-800 text-sm overflow-x-auto">
              {([['info', 'Information'], ['ledger', 'Stock ledger'], ['prescriptions', 'Prescriptions'], ['administrations', 'Administrations']] as [Panel, string][]).map(([k, l]) => (
                <button key={k} onClick={() => setPanel(k)} className={`px-3 py-2 border-b-2 whitespace-nowrap ${panel === k ? 'border-[#176B4A] text-[#176B4A] font-medium' : 'border-transparent text-gray-500'}`}>{l}</button>
              ))}
            </div>

            {panel === 'info' && (
              <div className="grid md:grid-cols-2 gap-x-8 gap-y-5">
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">Medicine information</h4>
                  <Row k="Strength" v={item.strength} /><Row k="Manufacturer" v={item.manufacturer} /><Row k="Administration method" v={item.administration_method} />
                  <Row k="Requires prescription" v={item.requires_prescription ? 'Yes' : 'No'} />
                  <Row k="Milk withdrawal (days)" v={item.withdrawal_milk_days} /><Row k="Meat withdrawal (days)" v={item.withdrawal_meat_days} />
                  <Row k="Precautions" v={item.precautions} /><Row k="Instructions" v={item.instructions} />
                </div>
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">Stock information</h4>
                  <Row k="Stock unit" v={item.unit} /><Row k="Opening stock" v={s?.opening_stock} /><Row k="Received" v={s?.total_received} />
                  <Row k="Administered" v={s?.total_administered} /><Row k="Wastage" v={s?.wastage} /><Row k="Expired / written off" v={s?.expired_written_off} />
                  <Row k="Expired in stock (excluded)" v={s?.expired_in_stock} /><Row k="Target stock" v={item.target_stock} />
                  <Row k="Suggested purchase" v={s?.purchase_requirement} /><Row k="Storage" v={item.storage_info} /><Row k="Location" v={item.storage_location} />
                </div>
                <div className="md:col-span-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">Batches</h4>
                  {batches.length === 0 ? <p className="text-sm text-gray-400 italic">No batches recorded</p> : (
                    <table className="w-full text-sm"><thead><tr className="text-left text-xs text-gray-500"><th className="py-1">Batch</th><th>Expiry</th><th className="text-right">Remaining</th><th>Supplier</th></tr></thead>
                      <tbody>{batches.map((b: any) => {
                        const exp = b.expiry_date && b.expiry_date < new Date().toISOString().slice(0, 10);
                        return <tr key={b.id} className="border-t border-gray-50 dark:border-gray-800"><td className="py-1.5">{b.batch_number}</td>
                          <td className={exp ? 'text-red-600 font-medium' : ''}>{show(b.expiry_date)}{exp ? ' (expired)' : ''}</td>
                          <td className="text-right font-mono">{fmt(b.remaining_qty ?? 0)}</td><td>{show(b.supplier_name)}</td></tr>;
                      })}</tbody></table>
                  )}
                </div>
                <div className="md:col-span-2"><h4 className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">Description</h4>
                  <p className={`text-sm ${item.description ? 'text-gray-800 dark:text-gray-200' : 'text-gray-400 italic'}`}>{show(item.description)}</p></div>
              </div>
            )}

            {panel === 'ledger' && (
              ledgerQ.isLoading ? <p className="text-sm text-gray-400">Loading…</p> : ledger.length === 0 ? <p className="text-sm text-gray-400 italic">No stock movements yet</p> : (
                <table className="w-full text-sm"><thead><tr className="text-left text-xs text-gray-500"><th className="py-1">Date</th><th>Type</th><th className="text-right">Qty</th><th>Batch</th><th>Reason</th></tr></thead>
                  <tbody>{ledger.map((r: any, i: number) => (
                    <tr key={i} className="border-t border-gray-50 dark:border-gray-800"><td className="py-1.5">{show(r.date)}</td><td className="capitalize">{r.type}</td>
                      <td className={`text-right font-mono ${['administered', 'wastage', 'expired'].includes(r.type) ? 'text-red-600' : 'text-green-700'}`}>{fmt(r.quantity)}</td><td>{show(r.batch)}</td><td>{show(r.reason)}</td></tr>))}</tbody></table>)
            )}

            {panel === 'administrations' && (() => {
              const rows = ledger.filter(r => r.type === 'administered');
              return ledgerQ.isLoading ? <p className="text-sm text-gray-400">Loading…</p> : rows.length === 0 ? <p className="text-sm text-gray-400 italic">No confirmed administrations yet</p> : (
                <table className="w-full text-sm"><thead><tr className="text-left text-xs text-gray-500"><th className="py-1">Date</th><th className="text-right">Quantity</th><th>Batch</th><th>Note</th></tr></thead>
                  <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-gray-50 dark:border-gray-800"><td className="py-1.5">{show(r.date)}</td><td className="text-right font-mono">{fmt(r.quantity)} {item.unit}</td><td>{show(r.batch)}</td><td>{show(r.reason)}</td></tr>)}</tbody></table>);
            })()}

            {panel === 'prescriptions' && (
              rxQ.isLoading ? <p className="text-sm text-gray-400">Loading…</p> : rx.length === 0 ? <p className="text-sm text-gray-400 italic">No prescriptions use this medicine</p> : (
                <table className="w-full text-sm"><thead><tr className="text-left text-xs text-gray-500"><th className="py-1">Date</th><th>For</th><th>Vet</th><th>Status</th></tr></thead>
                  <tbody>{rx.map((r: any) => <tr key={r.id} className="border-t border-gray-50 dark:border-gray-800"><td className="py-1.5">{show(r.prescription_date)}</td><td className="capitalize">{r.entity_type}: {r.entity_id}</td><td>{show(r.vet_name)}</td><td>{show(r.status)}</td></tr>)}</tbody></table>)
            )}

            <div className="flex flex-wrap gap-2 pt-2 border-t border-gray-100 dark:border-gray-800">
              <Btn tone="primary" icon={Pencil} onClick={() => onEdit(item)}>Edit Medicine</Btn>
              <Btn icon={Package} onClick={() => onAddStock(item)}>Add Stock</Btn>
              <Btn icon={BookOpen} onClick={() => setPanel('ledger')}>View Stock Ledger</Btn>
              <Btn icon={FileText} onClick={() => setPanel('prescriptions')}>View Prescriptions</Btn>
              <Btn icon={History} onClick={() => setPanel('administrations')}>View Administration History</Btn>
              {item.photo_url && <Btn icon={Maximize2} onClick={() => setFullImage(true)}>View Full Image</Btn>}
              <button onClick={onClose} className="ml-auto px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg">Close</button>
            </div>
          </div>
        )}
      </div>
      {fullImage && item?.photo_url && (
        <div className="fixed inset-0 z-[60] bg-black/85 flex items-center justify-center p-4" onClick={e => { e.stopPropagation(); setFullImage(false); }}>
          <button className="absolute top-4 right-4 text-white p-2" aria-label="Close image"><X className="w-6 h-6" /></button>
          <AuthImage src={item.photo_url} alt={item.name} className="max-h-[90vh] max-w-[95vw] object-contain rounded-lg" />
        </div>
      )}
    </div>
  );
}
