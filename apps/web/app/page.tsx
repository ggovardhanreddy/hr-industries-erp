'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Navbar } from '@/components/marketing/Navbar';
import { Footer } from '@/components/marketing/Footer';

/* ─────────────────────────────────────────────
   Animated counter hook
───────────────────────────────────────────── */
function useCounter(target: number, duration = 2000, started = false) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!started) return;
    let start = 0;
    const step = Math.ceil(target / (duration / 16));
    const timer = setInterval(() => {
      start += step;
      if (start >= target) { setCount(target); clearInterval(timer); }
      else setCount(start);
    }, 16);
    return () => clearInterval(timer);
  }, [target, duration, started]);
  return count;
}

/* ─────────────────────────────────────────────
   Scroll-reveal hook
───────────────────────────────────────────── */
function useInView(threshold = 0.15) {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setInView(true); obs.disconnect(); } }, { threshold });
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);
  return { ref, inView };
}

/* ─────────────────────────────────────────────
   Feature cards data
───────────────────────────────────────────── */
const features = [
  {
    icon: '🐄',
    title: 'Cow Management',
    desc: 'Complete digital profiles for every animal — breed, age, health history, lactation cycles and more.',
    color: 'from-emerald-500/10 to-teal-500/10',
  },
  {
    icon: '🥛',
    title: 'Milk Tracking',
    desc: 'Session-wise recording (AM/PM) with trend charts, yield comparisons and automated reports.',
    color: 'from-sky-500/10 to-blue-500/10',
  },
  {
    icon: '💉',
    title: 'Health & Medicine',
    desc: 'Veterinary records, vaccination schedules, prescriptions and treatment histories at your fingertips.',
    color: 'from-rose-500/10 to-pink-500/10',
  },
  {
    icon: '🌾',
    title: 'Feed Management',
    desc: 'Stock control, feed distribution schedules, cost tracking per cow and inventory alerts.',
    color: 'from-amber-500/10 to-yellow-500/10',
  },
  {
    icon: '👷',
    title: 'Worker Management',
    desc: 'Attendance tracking, task assignment, payroll integration for all farm staff and managers.',
    color: 'from-violet-500/10 to-purple-500/10',
  },
  {
    icon: '📊',
    title: 'Reports & Analytics',
    desc: 'Data-driven decisions with exportable Excel reports, profit analysis and performance dashboards.',
    color: 'from-orange-500/10 to-red-500/10',
  },
];

const steps = [
  { icon: '📝', step: '01', title: 'Record', desc: 'Log morning and evening milk sessions, feed distributed, medicines given and worker attendance — takes under 5 minutes.' },
  { icon: '📡', step: '02', title: 'Track', desc: 'The system automatically builds trends, flags anomalies, and surfaces actionable insights for each cow and batch.' },
  { icon: '📈', step: '03', title: 'Report', desc: 'Generate professional reports for owners, accountants and veterinarians — export to Excel or view live dashboards.' },
];

const trustItems = [
  { icon: '🔒', label: 'Bank-level security', sub: 'JWT auth + Supabase RLS' },
  { icon: '☁️', label: 'Cloud-based', sub: 'Access from any device' },
  { icon: '📱', label: 'Mobile-friendly', sub: 'Works on Android & iOS' },
  { icon: '₹', label: 'INR currency', sub: 'Built for Indian farms' },
  { icon: '🕐', label: 'IST timezone', sub: 'Localised for India' },
  { icon: '🌐', label: 'Hindi-friendly UI', sub: 'Regional language support' },
];

/* ─────────────────────────────────────────────
   Main page
───────────────────────────────────────────── */
export default function HomePage() {
  const { ref: statsRef, inView: statsInView } = useInView();
  const { ref: featuresRef, inView: featuresInView } = useInView(0.05);
  const { ref: stepsRef, inView: stepsInView } = useInView(0.1);

  const cattle = useCounter(500, 2200, statsInView);
  const litres = useCounter(10000, 2400, statsInView);
  const years = useCounter(15, 1800, statsInView);
  const records = useCounter(50000, 2600, statsInView);

  return (
    <>
      <style>{`
        @keyframes float {
          0%, 100% { transform: perspective(1000px) rotateY(-15deg) rotateX(5deg) translateY(0px); }
          50%        { transform: perspective(1000px) rotateY(-15deg) rotateX(5deg) translateY(-12px); }
        }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(28px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes shimmer {
          0%   { background-position: -200% center; }
          100% { background-position: 200% center; }
        }
        @keyframes pulse-ring {
          0%   { transform: scale(1); opacity: 0.6; }
          100% { transform: scale(1.6); opacity: 0; }
        }
        .hero-animate { animation: fadeUp 0.8s ease both; }
        .hero-animate-1 { animation: fadeUp 0.8s 0.1s ease both; }
        .hero-animate-2 { animation: fadeUp 0.8s 0.25s ease both; }
        .hero-animate-3 { animation: fadeUp 0.8s 0.4s ease both; }
        .hero-animate-4 { animation: fadeUp 0.8s 0.55s ease both; }
        .card-float      { animation: float 5s ease-in-out infinite; }
        .feature-card:hover { transform: translateY(-6px); box-shadow: 0 20px 40px rgba(0,0,0,0.12); }
      `}</style>

      <Navbar />

      {/* ─── HERO ─── */}
      <section className="relative min-h-screen bg-gradient-to-br from-[#142B45] via-[#1a3858] to-[#0f2035] flex items-center overflow-hidden">
        {/* Grid overlay */}
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage: 'linear-gradient(#176B4A 1px, transparent 1px), linear-gradient(90deg, #176B4A 1px, transparent 1px)',
            backgroundSize: '50px 50px',
          }}
        />
        {/* Glow blobs */}
        <div className="absolute top-1/4 right-1/4 w-96 h-96 bg-[#176B4A]/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-1/4 left-1/3 w-80 h-80 bg-[#C5A45A]/10 rounded-full blur-3xl pointer-events-none" />

        <div className="container mx-auto px-6 pt-20 pb-16 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center relative z-10">
          {/* Left — text */}
          <div>
            <div className="hero-animate inline-flex items-center gap-2 bg-[#176B4A]/20 border border-[#176B4A]/40 rounded-full px-4 py-2 mb-6">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-green-400" />
              </span>
              <span className="text-green-400 text-sm font-medium">HR FARMS — Digital Dairy Management</span>
            </div>

            <h1 className="hero-animate-1 text-4xl sm:text-5xl lg:text-6xl font-black text-white leading-[1.1] mb-6 tracking-tight">
              Modern Digital<br />
              <span
                className="text-transparent bg-clip-text"
                style={{
                  backgroundImage: 'linear-gradient(90deg, #C5A45A, #e8c97a, #C5A45A)',
                  backgroundSize: '200% auto',
                  animation: 'shimmer 3s linear infinite',
                }}
              >
                Farm Management
              </span>
            </h1>

            <p className="hero-animate-2 text-white/70 text-lg leading-relaxed mb-8 max-w-lg">
              Complete dairy farm operations from cow health to milk records, all in one place.
              Built specifically for Indian farms with ₹ INR, IST and regional support.
            </p>

            <div className="hero-animate-3 flex flex-col sm:flex-row gap-4 mb-12">
              <Link
                href="/auth/login"
                className="inline-flex items-center justify-center gap-2 bg-[#176B4A] hover:bg-[#1a7d57] text-white font-semibold px-7 py-3.5 rounded-xl transition-all duration-200 hover:shadow-xl hover:shadow-[#176B4A]/30 hover:-translate-y-0.5 text-sm"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
                </svg>
                Login to ERP
              </Link>
              <a
                href="#features"
                className="inline-flex items-center justify-center gap-2 bg-white/10 hover:bg-white/15 border border-white/20 text-white font-semibold px-7 py-3.5 rounded-xl transition-all duration-200 text-sm backdrop-blur-sm"
              >
                Learn More
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </a>
            </div>

            {/* Stats row */}
            <div className="hero-animate-4 grid grid-cols-3 gap-6">
              {[
                { value: '500+', label: 'Cows Managed' },
                { value: '10,000+', label: 'Litres Daily' },
                { value: '100%', label: 'Digital' },
              ].map((s) => (
                <div key={s.label}>
                  <div className="text-2xl font-black text-[#C5A45A]">{s.value}</div>
                  <div className="text-white/50 text-xs mt-0.5">{s.label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Right — 3D dashboard card */}
          <div className="hidden lg:flex items-center justify-center">
            <div
              className="card-float bg-white/8 backdrop-blur-sm rounded-2xl p-5 border border-white/15 shadow-2xl w-80"
              style={{
                transform: 'perspective(1000px) rotateY(-15deg) rotateX(5deg)',
                transformOrigin: 'center center',
                background: 'linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.03) 100%)',
              }}
            >
              {/* Dashboard header */}
              <div className="flex items-center justify-between mb-5">
                <div>
                  <p className="text-white/50 text-xs">HR Farms ERP</p>
                  <p className="text-white font-bold text-sm">Morning Summary</p>
                </div>
                <div className="w-8 h-8 rounded-lg bg-[#176B4A]/30 flex items-center justify-center">
                  <span className="text-base">🐄</span>
                </div>
              </div>

              {/* Stat cards row */}
              <div className="grid grid-cols-2 gap-3 mb-4">
                <div className="bg-white/8 rounded-xl p-3 border border-white/10">
                  <p className="text-white/50 text-xs mb-1">Milk Today</p>
                  <p className="text-white font-black text-xl">2,847 <span className="text-xs font-normal text-white/50">L</span></p>
                  <div className="flex items-center gap-1 mt-1">
                    <span className="text-green-400 text-xs">↑ 4.2%</span>
                    <span className="text-white/30 text-xs">vs yesterday</span>
                  </div>
                </div>
                <div className="bg-white/8 rounded-xl p-3 border border-white/10">
                  <p className="text-white/50 text-xs mb-1">Active Cows</p>
                  <p className="text-white font-black text-xl">142 <span className="text-xs font-normal text-white/50">head</span></p>
                  <div className="flex items-center gap-1 mt-1">
                    <span className="text-blue-400 text-xs">● 134</span>
                    <span className="text-white/30 text-xs">milking</span>
                  </div>
                </div>
              </div>

              {/* Mini chart */}
              <div className="bg-white/5 rounded-xl p-3 border border-white/10 mb-4">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-white/50 text-xs">7-Day Milk Trend</span>
                  <span className="text-[#C5A45A] text-xs font-semibold">+8.3%</span>
                </div>
                <svg viewBox="0 0 220 48" className="w-full h-10" fill="none">
                  <defs>
                    <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#176B4A" stopOpacity="0.5" />
                      <stop offset="100%" stopColor="#176B4A" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path d="M0 38 C20 38 30 28 50 26 C70 24 80 30 100 20 C120 10 130 18 150 14 C170 10 185 8 220 4" stroke="#176B4A" strokeWidth="2" fill="none" />
                  <path d="M0 38 C20 38 30 28 50 26 C70 24 80 30 100 20 C120 10 130 18 150 14 C170 10 185 8 220 4 L220 48 L0 48 Z" fill="url(#chartGrad)" />
                  {[
                    [0, 38], [50, 26], [100, 20], [150, 14], [220, 4]
                  ].map(([x, y], i) => (
                    <circle key={i} cx={x} cy={y} r="3" fill="#176B4A" stroke="white" strokeWidth="1.5" />
                  ))}
                </svg>
              </div>

              {/* Quick tasks */}
              <div className="space-y-2">
                {[
                  { label: 'Morning milking', done: true },
                  { label: 'Feed distribution', done: true },
                  { label: 'Evening milking', done: false },
                ].map((t) => (
                  <div key={t.label} className="flex items-center gap-2.5">
                    <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${t.done ? 'bg-[#176B4A] border-[#176B4A]' : 'border-white/30'}`}>
                      {t.done && <svg className="w-2.5 h-2.5" fill="white" viewBox="0 0 12 12"><path d="M2 6l3 3 5-5" stroke="white" strokeWidth="1.5" fill="none" strokeLinecap="round" /></svg>}
                    </div>
                    <span className={`text-xs ${t.done ? 'text-white/40 line-through' : 'text-white/80'}`}>{t.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Scroll indicator */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 opacity-50">
          <span className="text-white/60 text-xs">Scroll to explore</span>
          <div className="w-5 h-8 border border-white/30 rounded-full flex justify-center pt-1">
            <div className="w-1 h-2 bg-white/60 rounded-full" style={{ animation: 'float 1.5s ease-in-out infinite' }} />
          </div>
        </div>
      </section>

      {/* ─── FEATURES ─── */}
      <section id="features" className="py-24 bg-[#F5F7FA]">
        <div className="container mx-auto px-6">
          <div
            ref={featuresRef}
            className={`text-center mb-16 transition-all duration-700 ${featuresInView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}
          >
            <span className="inline-block bg-[#176B4A]/10 text-[#176B4A] text-xs font-bold uppercase tracking-widest px-4 py-1.5 rounded-full mb-4">Platform Features</span>
            <h2 className="text-4xl font-black text-[#142B45] mb-4">Everything your dairy farm needs</h2>
            <p className="text-gray-500 max-w-xl mx-auto">One platform to manage the entire life of your farm — from individual cow health to business finance.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((f, i) => (
              <div
                key={f.title}
                className="feature-card bg-white rounded-2xl p-6 border border-gray-100 transition-all duration-300 cursor-default"
                style={{ transitionDelay: `${i * 60}ms` }}
              >
                <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${f.color} flex items-center justify-center text-2xl mb-4`}>
                  {f.icon}
                </div>
                <h3 className="text-[#142B45] font-bold text-lg mb-2">{f.title}</h3>
                <p className="text-gray-500 text-sm leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── STATS ─── */}
      <section className="py-24 bg-gradient-to-br from-[#142B45] to-[#0f2035] relative overflow-hidden">
        <div className="absolute inset-0 opacity-5" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, #176B4A 1px, transparent 0)', backgroundSize: '32px 32px' }} />
        <div className="container mx-auto px-6 relative z-10">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-black text-white mb-3">Farm Operations at Scale</h2>
            <p className="text-white/50">Numbers that reflect our commitment to digital agriculture</p>
          </div>

          <div ref={statsRef} className="grid grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              { value: cattle, suffix: '+', label: 'Cattle Managed', icon: '🐄' },
              { value: years, suffix: '+', label: 'Years Experience', icon: '🌾' },
              { value: litres, suffix: '+', label: 'Daily Litres', icon: '🥛' },
              { value: records, suffix: '+', label: 'Records Stored', icon: '📊' },
            ].map((stat, i) => (
              <div
                key={stat.label}
                className={`text-center transition-all duration-700 ${statsInView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}
                style={{ transitionDelay: `${i * 120}ms` }}
              >
                <div className="text-3xl mb-3">{stat.icon}</div>
                <div className="text-5xl font-black text-white mb-1 tabular-nums">
                  {stat.value.toLocaleString('en-IN')}<span className="text-[#C5A45A]">{stat.suffix}</span>
                </div>
                <div className="text-white/50 text-sm font-medium">{stat.label}</div>
                <div className="mt-3 h-0.5 w-12 bg-[#176B4A] mx-auto rounded-full" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── OPERATIONS STEPS ─── */}
      <section className="py-24 bg-white">
        <div className="container mx-auto px-6">
          <div
            ref={stepsRef}
            className={`text-center mb-16 transition-all duration-700 ${stepsInView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}
          >
            <span className="inline-block bg-[#142B45]/8 text-[#142B45] text-xs font-bold uppercase tracking-widest px-4 py-1.5 rounded-full mb-4">How It Works</span>
            <h2 className="text-4xl font-black text-[#142B45] mb-4">Daily Operations Made Simple</h2>
            <p className="text-gray-500 max-w-xl mx-auto">From morning milking to daily reports in three effortless steps.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
            {/* Connector line */}
            <div className="hidden md:block absolute top-14 left-1/3 right-1/3 h-0.5 bg-gradient-to-r from-[#176B4A] to-[#C5A45A]" />

            {steps.map((step, i) => (
              <div
                key={step.step}
                className={`relative text-center transition-all duration-700 ${stepsInView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}
                style={{ transitionDelay: `${i * 150}ms` }}
              >
                <div className="relative inline-flex">
                  <div className="w-28 h-28 rounded-2xl bg-gradient-to-br from-[#142B45] to-[#1a3858] flex items-center justify-center text-5xl mx-auto mb-6 shadow-xl shadow-[#142B45]/20">
                    {step.icon}
                  </div>
                  <div className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-[#C5A45A] flex items-center justify-center">
                    <span className="text-[#142B45] font-black text-xs">{step.step}</span>
                  </div>
                </div>
                <h3 className="text-[#142B45] font-black text-2xl mb-3">{step.title}</h3>
                <p className="text-gray-500 text-sm leading-relaxed max-w-xs mx-auto">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── TRUST SECTION ─── */}
      <section className="py-24 bg-[#F5F7FA]">
        <div className="container mx-auto px-6">
          <div className="text-center mb-14">
            <span className="inline-block bg-[#176B4A]/10 text-[#176B4A] text-xs font-bold uppercase tracking-widest px-4 py-1.5 rounded-full mb-4">Why HR FARMS ERP</span>
            <h2 className="text-4xl font-black text-[#142B45] mb-4">Built specifically for Indian dairy farms</h2>
            <p className="text-gray-500 max-w-lg mx-auto">Not a generic SaaS — purpose-built for the unique needs of Indian farm operations.</p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-5 max-w-3xl mx-auto">
            {trustItems.map((item) => (
              <div key={item.label} className="bg-white rounded-2xl p-5 border border-gray-100 flex items-center gap-4 hover:border-[#176B4A]/30 hover:shadow-md transition-all duration-200">
                <div className="w-11 h-11 rounded-xl bg-[#142B45]/5 flex items-center justify-center text-xl flex-shrink-0">
                  {item.icon}
                </div>
                <div>
                  <div className="text-[#142B45] font-semibold text-sm">{item.label}</div>
                  <div className="text-gray-400 text-xs mt-0.5">{item.sub}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── CTA BANNER + CONTACT ─── */}
      <section className="py-24 bg-gradient-to-br from-[#176B4A] to-[#0f4f35] relative overflow-hidden">
        <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'linear-gradient(45deg, #142B45 25%, transparent 25%), linear-gradient(-45deg, #142B45 25%, transparent 25%)', backgroundSize: '40px 40px' }} />
        <div className="container mx-auto px-6 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-start">
            {/* CTA text */}
            <div>
              <h2 className="text-4xl font-black text-white mb-4 leading-tight">
                Ready to digitise<br />your farm?
              </h2>
              <p className="text-white/70 text-lg mb-8 leading-relaxed">
                Join HR FARMS in building the future of digital dairy management. 
                Get started today — no setup fees, no contracts.
              </p>
              <div className="flex flex-col sm:flex-row gap-4">
                <Link
                  href="/auth/login"
                  className="inline-flex items-center justify-center gap-2 bg-white text-[#176B4A] font-black px-8 py-3.5 rounded-xl hover:bg-gray-50 transition-all duration-200 hover:shadow-xl hover:-translate-y-0.5 text-sm"
                >
                  Get Started — Login
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                  </svg>
                </Link>
                <Link
                  href="/about"
                  className="inline-flex items-center justify-center gap-2 border-2 border-white/30 text-white font-semibold px-8 py-3.5 rounded-xl hover:bg-white/10 transition-all duration-200 text-sm"
                >
                  Learn About HR Farms
                </Link>
              </div>
            </div>

            {/* Contact form */}
            <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-8 border border-white/20">
              <h3 className="text-white font-bold text-xl mb-6">Get in Touch</h3>
              <div className="space-y-4">
                <div>
                  <label className="text-white/70 text-sm font-medium block mb-1.5">Your Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Ravi Kumar"
                    className="w-full bg-white/10 border border-white/20 text-white placeholder-white/30 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-white/50 focus:bg-white/15 transition-all"
                  />
                </div>
                <div>
                  <label className="text-white/70 text-sm font-medium block mb-1.5">Phone Number</label>
                  <input
                    type="tel"
                    placeholder="+91 98765 43210"
                    className="w-full bg-white/10 border border-white/20 text-white placeholder-white/30 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-white/50 focus:bg-white/15 transition-all"
                  />
                </div>
                <div>
                  <label className="text-white/70 text-sm font-medium block mb-1.5">Message</label>
                  <textarea
                    rows={3}
                    placeholder="Tell us about your farm..."
                    className="w-full bg-white/10 border border-white/20 text-white placeholder-white/30 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-white/50 focus:bg-white/15 transition-all resize-none"
                  />
                </div>
                <button
                  type="button"
                  className="w-full bg-[#C5A45A] hover:bg-[#d4b46a] text-[#142B45] font-black py-3.5 rounded-xl transition-all duration-200 hover:shadow-lg text-sm"
                >
                  Send Message
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </>
  );
}
