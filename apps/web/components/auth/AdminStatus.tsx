'use client';

import { useState } from 'react';
import Link from 'next/link';
import { KeyRound, LogIn, LogOut, ScrollText, ShieldCheck, Eye } from 'lucide-react';
import { useAdminAuth } from './AdminAuth';

export function AdminStatus() {
  const { admin, ready, requireAdmin, logout } = useAdminAuth();
  const [pw, setPw] = useState(false);
  if (!ready) return null;
  if (!admin) {
    return (
      <div className="flex items-center gap-2">
        <span className="hidden sm:inline-flex items-center gap-1 text-xs text-gray-500"><Eye className="w-3.5 h-3.5" />Public view (read-only)</span>
        <button onClick={() => requireAdmin()} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#0B1F3A] text-white hover:bg-[#12305a]">
          <LogIn className="w-3.5 h-3.5" />Admin sign in
        </button>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-full" title="Signed in as administrator">
        <ShieldCheck className="w-3.5 h-3.5" />{admin.display_name}
      </span>
      <Link href="/audit" className="p-1.5 text-gray-500 hover:text-gray-800" title="Audit history"><ScrollText className="w-4 h-4" /></Link>
      <button onClick={() => setPw(true)} className="p-1.5 text-gray-500 hover:text-gray-800" title="Change password"><KeyRound className="w-4 h-4" /></button>
      <button onClick={() => logout()} className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50"><LogOut className="w-3.5 h-3.5" />Sign out</button>
      {pw && <ChangePassword onClose={() => setPw(false)} />}
    </div>
  );
}

function ChangePassword({ onClose }: { onClose: () => void }) {
  const [cur, setCur] = useState(''); const [next, setNext] = useState(''); const [again, setAgain] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null); const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (next !== again) return setMsg({ ok: false, text: 'The new passwords do not match' });
    setBusy(true);
    const r = await fetch('/api/v1/auth/change-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ current_password: cur, new_password: next }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    setMsg(r.ok ? { ok: true, text: 'Password changed. Other sessions were signed out.' } : { ok: false, text: j.error || 'Could not change password' });
    if (r.ok) { setCur(''); setNext(''); setAgain(''); }
  };
  const input = 'w-full mt-1 px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white text-gray-900';
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
      <form onSubmit={submit} className="w-full max-w-sm bg-white rounded-2xl shadow-2xl p-6 space-y-3">
        <h2 className="font-semibold text-gray-900">Change password</h2>
        <label className="block text-sm text-gray-700">Current password<input className={input} type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} required /></label>
        <label className="block text-sm text-gray-700">New password (4–12 characters)<input className={input} type="password" autoComplete="new-password" minLength={4} maxLength={12} value={next} onChange={(e) => setNext(e.target.value)} required /></label>
        <label className="block text-sm text-gray-700">Repeat new password<input className={input} type="password" autoComplete="new-password" minLength={4} maxLength={12} value={again} onChange={(e) => setAgain(e.target.value)} required /></label>
        {msg && <p role="alert" className={`text-sm rounded-lg px-3 py-2 ${msg.ok ? 'text-emerald-800 bg-emerald-50' : 'text-red-700 bg-red-50'}`}>{msg.text}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm rounded-lg border border-gray-300 text-gray-700">Close</button>
          <button type="submit" disabled={busy} className="px-4 py-2 text-sm rounded-lg bg-[#0B1F3A] text-white disabled:opacity-60">Change</button>
        </div>
      </form>
    </div>
  );
}
