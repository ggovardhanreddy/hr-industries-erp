'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Loader2, Lock } from 'lucide-react';
import { adminLogin } from '@/components/auth/AdminAuth';

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError(null);
    const r = await adminLogin(username.trim(), password);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    const next = params.get('next');
    // Only same-site relative paths: never redirect to an attacker-supplied URL.
    window.location.href = next && next.startsWith('/') && !next.startsWith('//') ? next : '/dairy';
  };
  const input = 'w-full mt-1 px-3 py-2.5 border border-gray-300 rounded-lg text-sm bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-amber-500';
  return (
    <div className="min-h-screen bg-[#0B1F3A] flex items-center justify-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm bg-white rounded-2xl shadow-2xl p-7 space-y-4">
        <div className="text-center">
          <span className="inline-flex p-3 rounded-xl bg-[#0B1F3A] text-[#C9A227] mb-3"><Lock className="w-5 h-5" /></span>
          <h1 className="text-lg font-semibold text-gray-900">HR INDUSTRIES</h1>
          <p className="text-sm text-gray-500">Administrator sign-in</p>
        </div>
        <label className="block text-sm text-gray-700">Username
          <input className={input} autoFocus autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required />
        </label>
        <label className="block text-sm text-gray-700">Password
          <input className={input} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        {error && <p role="alert" className="text-sm text-red-700 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
        <button type="submit" disabled={busy} className="w-full py-2.5 rounded-lg bg-[#0B1F3A] text-white text-sm font-medium hover:bg-[#12305a] disabled:opacity-60 inline-flex items-center justify-center gap-2">
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}Sign in
        </button>
        <p className="text-center text-xs text-gray-500">Viewing only? <Link href="/dairy" className="text-[#176B4A] hover:underline">Continue as public viewer</Link></p>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return <Suspense><LoginForm /></Suspense>;
}
