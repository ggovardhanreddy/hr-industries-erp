'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Download, Share, X } from 'lucide-react';

const KEY = 'hrg_install_dismissed_until';
const DAYS = 14;

interface BIPEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

const read = () => { try { return Number(localStorage.getItem(KEY) || 0); } catch { return 0; } };
const write = (v: number) => { try { localStorage.setItem(KEY, String(v)); } catch { /* private mode */ } };

/** Offers to install the app: native prompt on Android/desktop Chrome and Edge, instructions on iPhone/iPad. */
export function InstallPrompt() {
  const [evt, setEvt] = useState<BIPEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
    const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
    if (standalone || Date.now() < read()) return;

    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent) && !(window as any).MSStream;
    if (isIos) { setIos(true); const t = setTimeout(() => setShow(true), 4000); return () => clearTimeout(t); }

    const onPrompt = (e: Event) => { e.preventDefault(); setEvt(e as BIPEvent); setTimeout(() => setShow(true), 3000); };
    const onInstalled = () => { setShow(false); write(Date.now() + 365 * 86400e3); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled); };
  }, []);

  const dismiss = () => { setShow(false); write(Date.now() + DAYS * 86400e3); };
  const install = async () => {
    if (!evt) return;
    await evt.prompt();
    const { outcome } = await evt.userChoice;
    setEvt(null); setShow(false);
    if (outcome === 'dismissed') write(Date.now() + DAYS * 86400e3);
  };

  if (!show || (!evt && !ios)) return null;
  return (
    <div role="dialog" aria-label="Install the HR INDUSTRIES app" className="fixed inset-x-3 bottom-3 z-[90] mx-auto max-w-md rounded-2xl bg-[#0B1F3A] text-white shadow-2xl p-4 flex gap-3 items-start">
      <span className="p-2 rounded-lg bg-white/10 text-[#C9A227] shrink-0"><Download className="w-5 h-5" /></span>
      <div className="flex-1 text-sm">
        <p className="font-semibold">Install the HR INDUSTRIES app</p>
        {ios ? (
          <p className="text-white/80 mt-0.5">Tap <Share className="inline w-4 h-4 -mt-1" /> Share, then <b>Add to Home Screen</b>.</p>
        ) : (
          <p className="text-white/80 mt-0.5">Open it like an app from your home screen or desktop.</p>
        )}
        <div className="flex items-center gap-3 mt-3">
          {!ios && <button onClick={install} className="px-4 py-1.5 rounded-lg bg-[#C9A227] text-[#0B1F3A] font-semibold hover:brightness-110">Install</button>}
          <Link href="/install" onClick={dismiss} className="text-white/80 underline">Other options</Link>
          <button onClick={dismiss} className="text-white/60 hover:text-white">Not now</button>
        </div>
      </div>
      <button onClick={dismiss} aria-label="Close" className="text-white/60 hover:text-white"><X className="w-4 h-4" /></button>
    </div>
  );
}
