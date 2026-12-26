'use client';

import { useState } from 'react';
import { api } from '@/lib/api/client';

const inr = (n: number) => `₹${Number(n).toLocaleString('en-IN')}`;

/** Salary calculated from attendance: credit (earnings) and debit (deductions). Preview only; nothing is saved. */
export function PayslipButton({ id, name }: { id: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [adv, setAdv] = useState('');
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = async (m = month, a = adv) => {
    setErr(null);
    try { const r: any = await api.get(`/api/v1/employees/${id}/payslip?month=${m}${a ? `&advance_deduct=${Number(a)}` : ''}`); setD(r?.data ?? r); }
    catch (e: any) { setErr(e.message || 'Could not calculate'); setD(null); }
  };
  return (
    <>
      <button className="text-xs text-blue-700 hover:underline" onClick={() => { setOpen(true); load(); }}>Payslip</button>
      {open && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-xl p-5 w-full max-w-md space-y-3">
            <h3 className="font-semibold">Payslip – {name}</h3>
            <div className="flex gap-2">
              <input type="month" value={month} onChange={e => { setMonth(e.target.value); load(e.target.value); }} className="px-3 py-2 text-sm border rounded-lg" aria-label="Month" />
              <input type="number" min="0" placeholder="Advance to recover" value={adv} onChange={e => setAdv(e.target.value)} onBlur={() => load()} className="px-3 py-2 text-sm border rounded-lg flex-1" />
            </div>
            {err && <p className="text-sm text-red-600">{err}</p>}
            {d && (<div className="text-sm space-y-2">
              <p className="text-gray-600">Present {d.attendance.present} · Half days {d.attendance.half_day} · Absent {d.attendance.absent} · Leave {d.attendance.leave} · Payable days {d.payable_days}</p>
              <table className="w-full"><thead><tr className="text-left text-xs text-gray-500"><th>Item</th><th className="text-right">Credit</th><th className="text-right">Debit</th></tr></thead><tbody>
                <tr className="border-t"><td>Earned salary ({inr(d.daily_rate)}/day)</td><td className="text-right">{inr(d.credit.earned_salary)}</td><td /></tr>
                <tr className="border-t"><td>Advance recovery (outstanding {inr(d.advance_outstanding)})</td><td /><td className="text-right">{inr(d.debit.advance_recovery)}</td></tr>
                <tr className="border-t font-semibold"><td>Net pay</td><td className="text-right" colSpan={2}>{inr(d.net_pay)}</td></tr></tbody></table>
              {d.already_saved && <p className="text-xs text-amber-700">A salary entry for this month already exists ({d.already_saved.status}).</p>}
              <p className="text-xs text-gray-400">{d.rules}</p></div>)}
            <div className="flex justify-end"><button className="px-3 py-2 text-sm" onClick={() => setOpen(false)}>Close</button></div>
          </div></div>)}
    </>
  );
}
