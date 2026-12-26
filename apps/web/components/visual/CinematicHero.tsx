import Link from 'next/link';
import { Sprout, Milk, Bird, Factory, LayoutDashboard, ChevronDown } from 'lucide-react';
import { FarmScene } from './FarmScene';
import { Reveal } from './motion';

const ENTRIES = [
  { href: '/farm', label: 'HR Farms', sub: 'Pasture, herd and shed', icon: Sprout },
  { href: '/dairy', label: 'Dairy Operations', sub: 'Cows, milk, health', icon: Milk },
  { href: '/poultry', label: 'Poultry', sub: 'Batches and eggs', icon: Bird },
  { href: '/paper', label: 'Paper Industry', sub: 'Machines and output', icon: Factory },
  { href: '/dashboard', label: 'Business Management', sub: 'The ERP platform', icon: LayoutDashboard },
];

export function CinematicHero() {
  return (
    <section className="relative min-h-[100svh] flex flex-col overflow-hidden bg-[#0b1e33] text-white" aria-labelledby="hero-title">
      <FarmScene />
      <div className="relative z-10 flex-1 flex items-center">
        <div className="container mx-auto px-6 max-w-7xl pt-28 pb-10">
          <Reveal>
            <span className="inline-flex items-center gap-2 glass rounded-full px-4 py-1.5 text-xs font-semibold tracking-[0.2em] uppercase text-[#e9d9a6]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#c5a45a]" aria-hidden="true" />HR INDUSTIES
            </span>
          </Reveal>
          <Reveal delay={120}>
            <h1 id="hero-title" className="mt-6 font-serif font-bold leading-[1.05] text-5xl sm:text-6xl xl:text-7xl max-w-4xl drop-shadow-[0_6px_24px_rgba(0,0,0,.45)]">
              Growing Together.<br /><span className="gold-text">Managing Smarter.</span>
            </h1>
          </Reveal>
          <Reveal delay={240}>
            <p className="mt-6 max-w-2xl text-lg sm:text-xl text-white/85 leading-relaxed drop-shadow-[0_2px_10px_rgba(0,0,0,.5)]">
              Building a smarter future through agriculture, industry and technology.
            </p>
          </Reveal>
          <Reveal delay={360}>
            <div className="mt-9 flex flex-wrap gap-4">
              <a href="#businesses" className="px-7 py-3.5 rounded-xl bg-gradient-to-b from-[#e9d9a6] to-[#c5a45a] text-[#142B45] font-semibold shadow-[0_10px_30px_rgba(197,164,90,.4)] hover:brightness-105 transition">Explore our businesses</a>
              <Link href="/dashboard" className="px-7 py-3.5 rounded-xl glass font-semibold hover:bg-white/20 transition">Open business management</Link>
            </div>
          </Reveal>
        </div>
      </div>
      <div className="relative z-10 container mx-auto px-6 max-w-7xl pb-8">
        <Reveal delay={480}>
          <ul className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {ENTRIES.map(({ href, label, sub, icon: Icon }) => (
              <li key={href}>
                <Link href={href} className="glass lift flex items-center gap-3 rounded-2xl p-3.5 md:p-4 h-full">
                  <span className="shrink-0 grid place-items-center w-10 h-10 rounded-xl bg-gradient-to-br from-[#e9d9a6] to-[#c5a45a] text-[#142B45]"><Icon className="w-5 h-5" aria-hidden="true" /></span>
                  <span className="min-w-0"><span className="block font-semibold text-sm leading-tight">{label}</span><span className="block text-xs text-white/70 truncate">{sub}</span></span>
                </Link>
              </li>))}
          </ul>
        </Reveal>
        <a href="#businesses" className="mt-6 mx-auto flex w-fit flex-col items-center text-[11px] tracking-[0.25em] uppercase text-white/70 hover:text-white" aria-label="Scroll to businesses">
          Scroll<ChevronDown className="w-4 h-4 mt-1" style={{ animation: 'hr-scroll 1.8s ease-in-out infinite' }} />
        </a>
      </div>
    </section>
  );
}
