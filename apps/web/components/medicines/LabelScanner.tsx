'use client';

import { useEffect, useState } from 'react';
import { Loader2, ScanLine, X, AlertTriangle, Sparkles } from 'lucide-react';
import { api, apiClient } from '@/lib/api/client';
import { parseLabelText, DOSAGE_FORMS, CATEGORIES, type ScanResult, type ScannedField } from '@/lib/medicine-label';

const TESSERACT_URL = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
const body = (r: any) => (r && typeof r === 'object' && 'data' in r ? r.data : r);
const inputCls = 'w-full px-2.5 py-1.5 border border-gray-200 dark:border-gray-700 rounded-md text-sm bg-white dark:bg-gray-800';

function loadTesseract(): Promise<any> {
  const w = window as any;
  if (w.Tesseract) return Promise.resolve(w.Tesseract);
  return new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = TESSERACT_URL; el.async = true;
    el.onload = () => (w.Tesseract ? resolve(w.Tesseract) : reject(new Error('OCR library did not start')));
    el.onerror = () => reject(new Error('Could not load the OCR library. Check the internet connection, or enter the details manually.'));
    document.head.appendChild(el);
  });
}

export type ScanApply = Partial<Record<'name' | 'brand_name' | 'generic_name' | 'strength' | 'dosage_form' | 'category' | 'manufacturer' | 'description', string>> & { batch_number?: string; expiry_date?: string };

const FIELD_LABEL: Record<string, string> = {
  name: 'Medicine name', brand_name: 'Brand', generic_name: 'Generic name', strength: 'Strength', dosage_form: 'Dosage form',
  category: 'Category', manufacturer: 'Manufacturer', description: 'Description (draft)', batch_number: 'Batch number', expiry_date: 'Expiry date',
};
const SOURCE_LABEL = { label: 'Read directly from label', suggestion: 'Suggestion', not_identified: 'Not identified' } as const;

/**
 * Runs OCR in the browser (the photo never leaves this device), shows an editable review screen,
 * and only hands values back after the administrator confirms. Nothing is saved from here.
 */
export function LabelScanner({ file, onApply, onSaveNow, onCancel, onRescan }: {
  file: File; onApply: (v: ScanApply) => void; onSaveNow: (v: ScanApply) => void; onCancel: () => void; onRescan: () => void;
}) {
  const [phase, setPhase] = useState<'loading' | 'ocr' | 'ai' | 'review' | 'error'>('loading');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [res, setRes] = useState<ScanResult | null>(null);
  const [vals, setVals] = useState<Record<string, string>>({});
  const [aiNote, setAiNote] = useState('');

  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        setPhase('loading');
        const T = await loadTesseract();
        if (dead) return;
        setPhase('ocr');
        const out = await T.recognize(file, 'eng', { logger: (m: any) => { if (!dead && m.status === 'recognizing text') setProgress(Math.round((m.progress ?? 0) * 100)); } });
        if (dead) return;
        const text: string = out?.data?.text ?? '';
        const conf = Math.max(0, Math.min(1, (out?.data?.confidence ?? 60) / 100));
        const parsed = parseLabelText(text, conf);

        // Optional AI assist: only the OCR *text* is sent, never the photo. Skipped silently if unavailable.
        if (text.trim().length >= 8) {
          setPhase('ai');
          try {
            const r = body(await api.post<any>('/api/v1/medicines/scan-assist', { ocr_text: text.slice(0, 4000) }));
            if (r?.available && r.suggestions) {
              for (const [k, v] of Object.entries<string>(r.suggestions)) {
                const f = (parsed as any)[k] as ScannedField | undefined;
                if (f && f.source === 'not_identified' && v) { f.value = v; f.source = 'suggestion'; f.confidence = 0.5; f.needs_verification = true; }
              }
              setAiNote('AI suggestions were used only to fill fields the label reader could not find.');
            } else if (r?.reason) setAiNote(r.reason);
          } catch (e: any) { setAiNote(e?.message?.includes('limit') ? e.message : 'AI assist unavailable; using the label reader only.'); }
        }
        if (dead) return;
        setRes(parsed);
        const v: Record<string, string> = {};
        for (const k of Object.keys(FIELD_LABEL)) v[k] = (parsed as any)[k].value;
        setVals(v); setPhase('review');
      } catch (e: any) { if (!dead) { setError(e?.message || 'Scan failed'); setPhase('error'); } }
    })();
    return () => { dead = true; };
  }, [file]);

  const out = (): ScanApply => ({
    name: vals.name?.trim(), brand_name: vals.brand_name?.trim(), generic_name: vals.generic_name?.trim(), strength: vals.strength?.trim(),
    dosage_form: vals.dosage_form, category: vals.category, manufacturer: vals.manufacturer?.trim(), description: vals.description?.trim(),
    batch_number: vals.batch_number?.trim(), expiry_date: vals.expiry_date,
  });

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60">
      <div className="bg-white dark:bg-gray-900 rounded-xl shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
          <h3 className="flex items-center gap-2 font-semibold text-gray-900 dark:text-white"><ScanLine className="w-5 h-5 text-[#176B4A]" />Scan medicine label</h3>
          <button type="button" onClick={onCancel} aria-label="Cancel scan"><X className="w-4 h-4" /></button>
        </div>

        {(phase === 'loading' || phase === 'ocr' || phase === 'ai') && (
          <div className="p-10 text-center space-y-3">
            <Loader2 className="w-8 h-8 mx-auto animate-spin text-[#176B4A]" />
            <p className="text-sm text-gray-600 dark:text-gray-300">
              {phase === 'loading' ? 'Preparing the label reader…' : phase === 'ocr' ? `Reading the label… ${progress}%` : 'Checking the text…'}
            </p>
            <p className="text-xs text-gray-400">The photo is read on this device and is not sent to any AI provider.</p>
          </div>
        )}

        {phase === 'error' && (
          <div className="p-6 space-y-4">
            <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">{error}</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={onRescan} className="px-4 py-2 text-sm border rounded-lg">Choose another photo</button>
              <button type="button" onClick={onCancel} className="px-4 py-2 text-sm bg-[#176B4A] text-white rounded-lg">Enter details manually</button>
            </div>
          </div>
        )}

        {phase === 'review' && res && (
          <div className="p-5 space-y-4">
            <p className="text-sm text-gray-500">Check every value against the physical label. Nothing is saved until you confirm.</p>
            {res.warnings.length > 0 && (
              <ul className="text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded-lg p-3 space-y-1">
                {res.warnings.map((w, i) => <li key={i} className="flex gap-1.5"><AlertTriangle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />{w}</li>)}
              </ul>
            )}
            {aiNote && <p className="text-xs text-gray-500 flex gap-1.5"><Sparkles className="w-3.5 h-3.5 mt-0.5" />{aiNote}</p>}
            <div className="space-y-3">
              {Object.keys(FIELD_LABEL).map(k => {
                const f: ScannedField = (res as any)[k];
                const empty = !vals[k];
                return (
                  <div key={k}>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-medium text-gray-600 dark:text-gray-300">{FIELD_LABEL[k]}</label>
                      <span className="text-[11px] text-gray-400">
                        {SOURCE_LABEL[f.source]}{f.source !== 'not_identified' && ` · ${Math.round(f.confidence * 100)}%`}
                        {(f.needs_verification || empty) && <span className="ml-1.5 px-1.5 py-0.5 rounded bg-yellow-100 text-yellow-800">Needs verification</span>}
                      </span>
                    </div>
                    {k === 'dosage_form' ? (
                      <select className={inputCls} value={vals[k]} onChange={e => setVals(v => ({ ...v, [k]: e.target.value }))}><option value="">—</option>{DOSAGE_FORMS.map(x => <option key={x}>{x}</option>)}</select>
                    ) : k === 'category' ? (
                      <select className={inputCls} value={vals[k]} onChange={e => setVals(v => ({ ...v, [k]: e.target.value }))}><option value="">—</option>{CATEGORIES.map(x => <option key={x} value={x}>{x}</option>)}</select>
                    ) : k === 'expiry_date' ? (
                      <input type="date" className={inputCls} value={vals[k]} onChange={e => setVals(v => ({ ...v, [k]: e.target.value }))} />
                    ) : k === 'description' ? (
                      <textarea rows={2} className={`${inputCls} resize-none`} value={vals[k]} onChange={e => setVals(v => ({ ...v, [k]: e.target.value }))} />
                    ) : (
                      <input className={inputCls} value={vals[k]} onChange={e => setVals(v => ({ ...v, [k]: e.target.value }))} placeholder="Not identified" />
                    )}
                  </div>
                );
              })}
            </div>
            <p className="text-xs text-gray-400">Batch number and expiry belong to a stock receipt: they are shown for checking and are recorded when you use Add Stock. Dosage, withdrawal periods, precautions and storage are never filled from a scan.</p>
            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-gray-100 dark:border-gray-800">
              <button type="button" onClick={onCancel} className="px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">Cancel</button>
              <button type="button" onClick={onRescan} className="px-3 py-2 text-sm border border-gray-200 rounded-lg">Rescan Photo</button>
              <button type="button" onClick={() => onApply(out())} className="px-3 py-2 text-sm border border-[#176B4A] text-[#176B4A] rounded-lg">Edit Details</button>
              <button type="button" disabled={!vals.name?.trim()} onClick={() => onSaveNow(out())} className="px-4 py-2 text-sm font-medium bg-[#176B4A] hover:bg-green-800 disabled:opacity-50 text-white rounded-lg">Confirm &amp; Save</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** Admin panel: AI availability, enable switch, daily limit and usage. */
export function AiAssistSettings({ onClose }: { onClose: () => void }) {
  const [st, setSt] = useState<any>(null);
  const [limit, setLimit] = useState('20');
  const [msg, setMsg] = useState('');
  const load = () => api.get<any>('/api/v1/medicines/ai/status').then(r => { const d = body(r); setSt(d); setLimit(String(d.daily_limit)); }).catch(e => setMsg(e.message || 'Administrator sign-in required'));
  useEffect(() => { load(); }, []);
  const save = async (enabled: boolean) => {
    setMsg('');
    try { await apiClient('/api/v1/medicines/ai/settings', { method: 'PUT', body: JSON.stringify({ enabled, daily_limit: Math.max(0, Math.min(1000, Number(limit) || 0)) }) }); await load(); setMsg('Saved.'); }
    catch (e: any) { setMsg(e.message || 'Could not save'); }
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white dark:bg-gray-900 rounded-xl shadow-xl w-full max-w-md p-5 space-y-3">
        <div className="flex justify-between items-center"><h3 className="font-semibold flex items-center gap-2"><Sparkles className="w-4 h-4 text-[#176B4A]" />AI label assist</h3><button onClick={onClose} aria-label="Close"><X className="w-4 h-4" /></button></div>
        {!st ? <p className="text-sm text-gray-500">{msg || 'Loading…'}</p> : (
          <>
            <p className="text-sm text-gray-600">Label reading (OCR) always runs free on the device. AI only tidies the extracted <em>text</em>; the photo is never sent.</p>
            <ul className="text-sm space-y-1">
              <li>Cloudflare Workers AI on this deployment: <b>{st.available ? 'connected' : 'not connected'}</b></li>
              <li>Model: <span className="font-mono text-xs">{st.model}</span></li>
              <li>Used today: <b>{st.used_today}</b> of {st.daily_limit} · this month: <b>{st.used_month}</b></li>
            </ul>
            <div className="flex items-center gap-2 text-sm">Daily limit <input type="number" min="0" max="1000" className="w-20 px-2 py-1 border rounded" value={limit} onChange={e => setLimit(e.target.value)} /></div>
            <div className="flex gap-2">
              <button onClick={() => save(!st.enabled)} className={`px-3 py-2 text-sm rounded-lg text-white ${st.enabled ? 'bg-red-600' : 'bg-[#176B4A]'}`}>{st.enabled ? 'Switch AI off' : 'Switch AI on'}</button>
              <button onClick={() => save(st.enabled)} className="px-3 py-2 text-sm border rounded-lg">Save limit</button>
            </div>
            {!st.available && <p className="text-xs text-gray-500">The Workers AI binding is not configured, so switching on has no effect until it is added in Cloudflare. Scanning still works without it.</p>}
            {msg && <p className="text-xs text-gray-600">{msg}</p>}
          </>
        )}
      </div>
    </div>
  );
}
