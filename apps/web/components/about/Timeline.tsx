'use client';

import { useState } from 'react';
import { timeline } from '@/lib/aboutContent';

/** Interactive company timeline: pick a milestone to read its details. Keyboard accessible. */
export function Timeline() {
  const [active, setActive] = useState(timeline[0].key);
  const current = timeline.find((t) => t.key === active) ?? timeline[0];

  return (
    <section id="timeline" className="py-20 bg-[#F5F7FA] scroll-mt-20" aria-labelledby="timeline-heading">
      <div className="container mx-auto px-6 max-w-6xl">
        <div className="text-center mb-12">
          <span className="inline-block text-xs font-bold uppercase tracking-[0.2em] text-[#9a7d36] mb-4">Our Business History</span>
          <h2 id="timeline-heading" className="font-serif text-3xl sm:text-4xl font-bold text-[#142B45]">Milestones since 2021</h2>
        </div>

        <div role="tablist" aria-label="Company milestones" className="relative grid grid-cols-2 md:grid-cols-4 gap-3 mb-10">
          <div className="hidden md:block absolute left-0 right-0 top-[22px] h-px bg-[#C5A45A]/50" aria-hidden="true" />
          {timeline.map((t) => {
            const on = t.key === active;
            return (
              <button
                key={t.key} role="tab" id={`tab-${t.key}`} aria-selected={on} aria-controls={`panel-${t.key}`}
                onClick={() => setActive(t.key)}
                className="relative flex flex-col items-center text-center gap-2 focus:outline-none group"
              >
                <span className={`relative z-10 w-11 h-11 rounded-full border-2 flex items-center justify-center text-[11px] font-bold transition-colors ${on ? 'bg-[#142B45] border-[#C5A45A] text-[#C5A45A]' : 'bg-white border-[#C5A45A]/50 text-[#142B45] group-hover:border-[#C5A45A] group-focus-visible:ring-2 group-focus-visible:ring-[#C5A45A]'}`}>
                  {t.year.replace('Mid-', '')}
                </span>
                <span className={`text-sm font-medium ${on ? 'text-[#142B45]' : 'text-gray-500'}`}>{t.title}</span>
              </button>
            );
          })}
        </div>

        <div role="tabpanel" id={`panel-${current.key}`} aria-labelledby={`tab-${current.key}`} className="bg-white rounded-2xl border border-gray-200 shadow-sm p-8 md:p-10 max-w-3xl mx-auto">
          <p className="text-xs uppercase tracking-widest text-[#9a7d36] mb-1">{current.year}</p>
          <h3 className="font-serif text-2xl font-bold text-[#142B45] mb-4">{current.title}</h3>
          <div className="space-y-4 text-gray-600 leading-relaxed">
            {current.body.map((p) => <p key={p.slice(0, 24)}>{p}</p>)}
          </div>
          {current.points.length > 0 && (
            <ul className="mt-5 grid sm:grid-cols-2 gap-x-6 gap-y-2 text-gray-600 text-sm">
              {current.points.map((p) => (
                <li key={p} className="flex gap-3"><span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#C5A45A] flex-shrink-0" aria-hidden="true" />{p}</li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
