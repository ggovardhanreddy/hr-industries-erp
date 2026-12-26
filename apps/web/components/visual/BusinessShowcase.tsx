import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { DairyScene, PoultryScene, PaperScene } from './Scenes';
import { Reveal } from './motion';
import { LiveCounters } from './LiveCounters';

const BLOCKS = [
  { id: 'farms', tone: 'from-[#0f3d2e] to-[#1b5e3f]', eyebrow: 'HR Farms · Dairy', title: 'Healthy herds, managed with care', href: '/dairy', cta: 'Open dairy operations', Scene: DairyScene,
    body: 'Two sheds, one clear picture: every cow, its health, feed, milk and breeding history in one place. Records are shared live between the website and the mobile app.', counters: true },
  { id: 'poultry', tone: 'from-[#142B45] to-[#1d3d63]', eyebrow: 'Poultry', title: 'Clean houses, consistent flocks', href: '/poultry', cta: 'Open poultry', Scene: PoultryScene,
    body: 'Batches, egg collection, feed use and bird counts tracked daily, so performance and hygiene problems show up early.' },
  { id: 'paper', tone: 'from-[#2a3441] to-[#46576b]', eyebrow: 'Paper Industry', title: 'Industrial output you can follow', href: '/paper', cta: 'Open paper industry', Scene: PaperScene,
    body: 'Machines, production runs and distribution organised for reliable supply, from the mill floor to the warehouse.' },
];

export function BusinessShowcase() {
  return (
    <section id="businesses" className="scroll-mt-16 bg-[#f3f5f7] py-16 lg:py-24" aria-labelledby="showcase-title">
      <div className="container mx-auto px-6 max-w-7xl">
        <Reveal><span className="text-xs font-bold uppercase tracking-[0.2em] text-[#9a7d36]">Our businesses</span>
          <h2 id="showcase-title" className="mt-3 font-serif text-3xl sm:text-4xl font-bold text-[#142B45] max-w-2xl">Three businesses. One connected platform.</h2></Reveal>
        <div className="mt-12 space-y-10 lg:space-y-16">
          {BLOCKS.map((b, i) => (
            <Reveal key={b.id}>
              <article id={b.id} className={`grid lg:grid-cols-2 overflow-hidden rounded-3xl bg-gradient-to-br ${b.tone} text-white shadow-[0_24px_60px_rgba(20,43,69,.25)] ring-1 ring-white/10`}>
                <div className={`relative aspect-[16/10] lg:aspect-auto lg:min-h-[380px] ${i % 2 ? 'lg:order-2' : ''}`}>
                  <b.Scene />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/25 to-transparent" aria-hidden="true" />
                </div>
                <div className="p-7 sm:p-10 flex flex-col justify-center">
                  <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#e9d9a6]">{b.eyebrow}</span>
                  <h3 className="mt-3 font-serif text-2xl sm:text-3xl font-bold leading-tight">{b.title}</h3>
                  <p className="mt-4 text-white/80 leading-relaxed">{b.body}</p>
                  {b.counters && <LiveCounters />}
                  <Link href={b.href} className="mt-7 inline-flex w-fit items-center gap-2 rounded-xl glass px-5 py-3 font-semibold hover:bg-white/20 transition">{b.cta}<ArrowRight className="w-4 h-4" aria-hidden="true" /></Link>
                </div>
              </article>
            </Reveal>))}
        </div>
      </div>
    </section>
  );
}
