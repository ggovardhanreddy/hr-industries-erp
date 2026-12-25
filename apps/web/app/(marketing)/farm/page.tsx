<<<<<<< HEAD
import type { Metadata } from 'next';
import Link from 'next/link';
import { Navbar } from '@/components/marketing/Navbar';
import { Footer } from '@/components/marketing/Footer';

export const metadata: Metadata = {
  title: 'Our Dairy Farm | HR Farms',
  description: 'Discover HR Farms — our dairy operation managing HF, Jersey, Sahiwal and Murrah Buffalo cattle.',
  robots: 'index, follow',
};

const breeds = [
  {
    emoji: '🐄',
    name: 'Holstein Friesian (HF)',
    origin: 'Netherlands / Germany',
    yield: '25–35 L/day',
    desc: 'Our highest-yielding breed. Known for black-and-white markings and exceptional milk production. Ideal for commercial dairy.',
    color: 'bg-slate-50 border-slate-200',
  },
  {
    emoji: '🐮',
    name: 'Jersey',
    origin: 'Jersey Island, UK',
    yield: '15–20 L/day',
    desc: 'Produces rich, high-fat milk perfect for butter and cheese. Hardy and adaptable to Indian climate conditions.',
    color: 'bg-amber-50 border-amber-200',
  },
  {
    emoji: '🐂',
    name: 'Sahiwal',
    origin: 'Punjab, India / Pakistan',
    yield: '10–15 L/day',
    desc: 'A prized indigenous breed — heat-tolerant, tick-resistant, and producing excellent quality milk with high fat content.',
    color: 'bg-orange-50 border-orange-200',
  },
  {
    emoji: '🦬',
    name: 'Murrah Buffalo',
    origin: 'Haryana / Punjab, India',
    yield: '15–20 L/day',
    desc: 'The world\'s highest-yielding buffalo breed. Rich milk with 7–8% fat — preferred for ghee and paneer production.',
    color: 'bg-stone-50 border-stone-200',
  },
];

const infra = [
  { icon: '🏠', label: 'Free-stall Sheds', desc: 'Climate-adapted housing with proper ventilation, shade and comfortable resting space per animal.' },
  { icon: '💧', label: 'Water Supply', desc: 'Bore wells with overhead tanks ensuring 24/7 clean water access — 70–100L per cow per day.' },
  { icon: '🌾', label: 'Feed Storage', desc: 'Covered godowns for dry fodder; silage pits and green fodder cultivation on our own land.' },
  { icon: '🧪', label: 'Milk Chilling', desc: 'Bulk milk coolers maintaining 4°C within 2 hours of milking to ensure freshness and quality.' },
  { icon: '🏥', label: 'Veterinary Room', desc: 'On-farm treatment area for routine check-ups, calving assistance and emergency care.' },
  { icon: '📡', label: 'Digital Systems', desc: 'Ear-tag based identification, digital milk meters and full ERP integration for every animal.' },
];

export default function FarmPage() {
  return (
    <>
      <Navbar />

      {/* Hero */}
      <section className="relative pt-32 pb-24 bg-gradient-to-br from-[#142B45] via-[#176B4A]/30 to-[#0f2035] overflow-hidden">
        <div className="absolute inset-0 opacity-[0.06]" style={{ backgroundImage: 'linear-gradient(#C5A45A 1px, transparent 1px), linear-gradient(90deg, #C5A45A 1px, transparent 1px)', backgroundSize: '60px 60px' }} />
        <div className="absolute top-20 left-1/4 w-96 h-96 bg-[#176B4A]/20 rounded-full blur-3xl" />

        <div className="container mx-auto px-6 relative z-10 max-w-5xl">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <span className="inline-block bg-[#176B4A]/30 text-green-300 text-xs font-bold uppercase tracking-widest px-4 py-1.5 rounded-full mb-6">Our Farm</span>
              <h1 className="text-5xl font-black text-white mb-6 leading-tight">The Heart of<br /><span className="text-[#C5A45A]">HR Farms</span></h1>
              <p className="text-white/65 text-lg leading-relaxed mb-8">
                A thriving dairy operation spanning multiple cattle sheds, managed with the precision of modern technology and the care of traditional Indian farming values.
              </p>
              <div className="grid grid-cols-3 gap-4">
                {[
                  { v: '500+', l: 'Head of cattle' },
                  { v: '4', l: 'Breeds managed' },
                  { v: '10K+', l: 'Litres daily' },
                ].map((s) => (
                  <div key={s.l} className="bg-white/10 border border-white/15 rounded-xl p-4 text-center">
                    <div className="text-2xl font-black text-[#C5A45A]">{s.v}</div>
                    <div className="text-white/50 text-xs mt-0.5">{s.l}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Farm illustration */}
            <div className="relative">
              <div className="bg-gradient-to-br from-[#176B4A]/30 to-[#142B45] rounded-3xl p-8 border border-white/10 shadow-2xl">
                <div className="text-center mb-6">
                  <div className="text-6xl mb-2">🐄</div>
                  <div className="text-white font-bold text-lg">Herd Overview</div>
                  <div className="text-white/50 text-sm">Live farm status</div>
                </div>
                <div className="space-y-3">
                  {[
                    { label: 'Milking Cows', value: 342, pct: 68, color: 'bg-emerald-500' },
                    { label: 'Dry Cows', value: 58, pct: 12, color: 'bg-amber-500' },
                    { label: 'Heifers', value: 65, pct: 13, color: 'bg-sky-500' },
                    { label: 'Calves', value: 35, pct: 7, color: 'bg-violet-500' },
                  ].map((row) => (
                    <div key={row.label}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-white/70">{row.label}</span>
                        <span className="text-white/90 font-semibold">{row.value}</span>
                      </div>
                      <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                        <div className={`h-full ${row.color} rounded-full`} style={{ width: `${row.pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Breeds */}
      <section className="py-20 bg-[#F5F7FA]">
        <div className="container mx-auto px-6 max-w-5xl">
          <div className="text-center mb-14">
            <span className="inline-block bg-[#176B4A]/10 text-[#176B4A] text-xs font-bold uppercase tracking-widest px-4 py-1.5 rounded-full mb-4">Our Herd</span>
            <h2 className="text-4xl font-black text-[#142B45] mb-3">Breeds we manage</h2>
            <p className="text-gray-500 max-w-xl mx-auto">We work with four carefully selected breeds, each chosen for their suitability to Indian conditions and production quality.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {breeds.map((b) => (
              <div key={b.name} className={`rounded-2xl p-7 border ${b.color}`}>
                <div className="flex items-start gap-4">
                  <div className="text-4xl">{b.emoji}</div>
                  <div className="flex-1">
                    <h3 className="text-[#142B45] font-black text-lg mb-0.5">{b.name}</h3>
                    <div className="flex flex-wrap gap-2 mb-3">
                      <span className="text-xs text-gray-500 bg-white/70 px-2 py-0.5 rounded-full border">📍 {b.origin}</span>
                      <span className="text-xs text-[#176B4A] bg-[#176B4A]/10 px-2 py-0.5 rounded-full font-semibold">🥛 {b.yield}</span>
                    </div>
                    <p className="text-gray-600 text-sm leading-relaxed">{b.desc}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Infrastructure */}
      <section className="py-20 bg-white">
        <div className="container mx-auto px-6 max-w-5xl">
          <div className="text-center mb-14">
            <span className="inline-block bg-[#142B45]/8 text-[#142B45] text-xs font-bold uppercase tracking-widest px-4 py-1.5 rounded-full mb-4">Infrastructure</span>
            <h2 className="text-4xl font-black text-[#142B45] mb-3">Farm facilities</h2>
            <p className="text-gray-500 max-w-lg mx-auto">World-class infrastructure built for animal welfare, operational efficiency and product quality.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {infra.map((item) => (
              <div key={item.label} className="p-6 rounded-2xl border border-gray-100 hover:border-[#176B4A]/30 hover:shadow-md transition-all">
                <div className="text-3xl mb-4">{item.icon}</div>
                <h3 className="text-[#142B45] font-bold mb-2">{item.label}</h3>
                <p className="text-gray-500 text-sm leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 bg-gradient-to-br from-[#142B45] to-[#0f2035] text-center">
        <div className="container mx-auto px-6">
          <div className="text-5xl mb-6">🌾</div>
          <h2 className="text-3xl font-black text-white mb-4">Manage your farm with the same system we use</h2>
          <p className="text-white/60 mb-8 max-w-lg mx-auto">Our ERP platform was built for farms exactly like yours. Start your digital journey today.</p>
          <Link href="/auth/login" className="inline-flex items-center gap-2 bg-[#176B4A] text-white font-black px-8 py-3.5 rounded-xl hover:bg-[#1a7d57] transition-all text-sm">
            Login to ERP →
          </Link>
        </div>
      </section>

      <Footer />
    </>
  );
}
=======
import type { Metadata } from 'next';
import Link from 'next/link';
import { Navbar } from '@/components/marketing/Navbar';
import { Footer } from '@/components/marketing/Footer';

export const metadata: Metadata = {
  title: 'Our Dairy Farm | HR Farms',
  description: 'HR Farms cattle breeds, herd overview and farm infrastructure.',
  robots: 'index, follow',
};

export default function FarmPage() {
  return (
    <>
      <Navbar />
      <section className="relative pt-32 pb-24 bg-gradient-to-br from-[#142B45] via-[#176B4A]/30 to-[#0f2035] overflow-hidden">
        <div className="absolute inset-0 opacity-[0.06]" style={{ backgroundImage: 'linear-gradient(#C5A45A 1px,transparent 1px),linear-gradient(90deg,#C5A45A 1px,transparent 1px)', backgroundSize: '60px 60px' }} />
        <div className="container mx-auto px-6 relative z-10 max-w-4xl text-center">
          <span className="inline-block bg-[#176B4A]/30 text-green-300 text-xs font-bold uppercase tracking-widest px-4 py-1.5 rounded-full mb-6">Our Farm</span>
          <h1 className="text-5xl font-black text-white mb-6 leading-tight">The Heart of <span className="text-[#C5A45A]">HR Farms</span></h1>
          <p className="text-white/65 text-xl leading-relaxed mb-10">A thriving dairy operation spanning multiple cattle sheds, managed with the precision of modern technology.</p>
          <div className="grid grid-cols-3 gap-6 max-w-lg mx-auto">
            {[{ v: '500+', l: 'Head of cattle' }, { v: '4', l: 'Breeds managed' }, { v: '10K+', l: 'Litres daily' }].map((s) => (
              <div key={s.l} className="bg-white/10 border border-white/15 rounded-xl p-4 text-center">
                <div className="text-2xl font-black text-[#C5A45A]">{s.v}</div>
                <div className="text-white/50 text-xs mt-0.5">{s.l}</div>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="py-20 bg-[#F5F7FA]">
        <div className="container mx-auto px-6 max-w-5xl">
          <div className="text-center mb-14">
            <span className="inline-block bg-[#176B4A]/10 text-[#176B4A] text-xs font-bold uppercase tracking-widest px-4 py-1.5 rounded-full mb-4">Our Herd</span>
            <h2 className="text-4xl font-black text-[#142B45] mb-3">Breeds we manage</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {[
              { emoji: '🐄', name: 'Holstein Friesian (HF)', origin: 'Netherlands / Germany', yld: '25–35 L/day', desc: 'Our highest-yielding breed with exceptional milk production. Ideal for commercial dairy operations.', color: 'bg-slate-50 border-slate-200' },
              { emoji: '🐮', name: 'Jersey', origin: 'Jersey Island, UK', yld: '15–20 L/day', desc: 'Produces rich, high-fat milk perfect for butter and cheese. Hardy and adaptable to Indian climate.', color: 'bg-amber-50 border-amber-200' },
              { emoji: '🐂', name: 'Sahiwal', origin: 'Punjab, India / Pakistan', yld: '10–15 L/day', desc: 'Prized indigenous breed — heat-tolerant, tick-resistant, with high-quality milk and high fat content.', color: 'bg-orange-50 border-orange-200' },
              { emoji: '🦬', name: 'Murrah Buffalo', origin: 'Haryana / Punjab, India', yld: '15–20 L/day', desc: "World's highest-yielding buffalo breed. Rich milk with 7–8% fat — preferred for ghee and paneer.", color: 'bg-stone-50 border-stone-200' },
            ].map((b) => (
              <div key={b.name} className={`rounded-2xl p-7 border ${b.color}`}>
                <div className="flex items-start gap-4">
                  <div className="text-4xl">{b.emoji}</div>
                  <div className="flex-1">
                    <h3 className="text-[#142B45] font-black text-lg mb-2">{b.name}</h3>
                    <div className="flex flex-wrap gap-2 mb-3">
                      <span className="text-xs text-gray-500 bg-white/70 px-2 py-0.5 rounded-full border">📍 {b.origin}</span>
                      <span className="text-xs text-[#176B4A] bg-[#176B4A]/10 px-2 py-0.5 rounded-full font-semibold">🥛 {b.yld}</span>
                    </div>
                    <p className="text-gray-600 text-sm leading-relaxed">{b.desc}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="py-20 bg-white">
        <div className="container mx-auto px-6 max-w-5xl">
          <div className="text-center mb-14">
            <span className="inline-block bg-[#142B45]/8 text-[#142B45] text-xs font-bold uppercase tracking-widest px-4 py-1.5 rounded-full mb-4">Infrastructure</span>
            <h2 className="text-4xl font-black text-[#142B45] mb-3">Farm facilities</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              { icon: '🏠', label: 'Free-stall Sheds', desc: 'Climate-adapted housing with proper ventilation, shade and comfortable resting space per animal.' },
              { icon: '💧', label: 'Water Supply', desc: 'Bore wells with overhead tanks ensuring 24/7 clean water access — 70–100L per cow per day.' },
              { icon: '🌾', label: 'Feed Storage', desc: 'Covered godowns for dry fodder; silage pits and green fodder cultivation on our own land.' },
              { icon: '🧪', label: 'Milk Chilling', desc: 'Bulk milk coolers maintaining 4°C within 2 hours of milking to ensure freshness and quality.' },
              { icon: '🏥', label: 'Veterinary Room', desc: 'On-farm treatment area for routine check-ups, calving assistance and emergency care.' },
              { icon: '📡', label: 'Digital Systems', desc: 'Ear-tag based identification, digital milk meters and full ERP integration for every animal.' },
            ].map((item) => (
              <div key={item.label} className="p-6 rounded-2xl border border-gray-100 hover:border-[#176B4A]/30 hover:shadow-md transition-all">
                <div className="text-3xl mb-4">{item.icon}</div>
                <h3 className="text-[#142B45] font-bold mb-2">{item.label}</h3>
                <p className="text-gray-500 text-sm leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="py-16 bg-gradient-to-br from-[#142B45] to-[#0f2035] text-center">
        <div className="container mx-auto px-6">
          <div className="text-5xl mb-6">🌾</div>
          <h2 className="text-3xl font-black text-white mb-4">Manage your farm with the same system we use</h2>
          <p className="text-white/60 mb-8 max-w-lg mx-auto">Our ERP platform was built for farms exactly like yours.</p>
          <Link href="/auth/login" className="inline-flex items-center gap-2 bg-[#176B4A] text-white font-black px-8 py-3.5 rounded-xl hover:bg-[#1a7d57] transition-all text-sm">Login to ERP →</Link>
        </div>
      </section>
      <Footer />
    </>
  );
}
>>>>>>> origin/feature/public-website
