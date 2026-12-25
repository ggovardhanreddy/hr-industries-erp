<<<<<<< HEAD
import type { Metadata } from 'next';
import Link from 'next/link';
import { Navbar } from '@/components/marketing/Navbar';
import { Footer } from '@/components/marketing/Footer';

export const metadata: Metadata = {
  title: 'Farm Operations | HR Farms',
  description: 'Discover how HR Farms manages daily dairy operations — milking, feeding, health checks and reporting.',
  robots: 'index, follow',
};

const schedule = [
  { time: '5:30 AM', event: 'Morning Milking', desc: 'All milking cows are rounded up and milked individually. Yield is recorded per session per cow via the ERP system.', icon: '🌅', color: 'border-l-amber-400' },
  { time: '7:00 AM', event: 'Feed Distribution', desc: 'Concentrate feed, green fodder and silage are distributed based on the AI-generated ration plan from the ERP feed module.', icon: '🌾', color: 'border-l-green-400' },
  { time: '9:00 AM', event: 'Health Inspection', desc: 'Daily walk-through by farm manager. Any sick animals are flagged in the system; treatments are recorded with medicine batch numbers.', icon: '🩺', color: 'border-l-blue-400' },
  { time: '12:00 PM', event: 'Afternoon Feed & Water', desc: 'Second feed round and water system check. Automatic waterers are inspected and maintained daily.', icon: '💧', color: 'border-l-sky-400' },
  { time: '3:00 PM', event: 'Veterinary Rounds', desc: 'Scheduled vet visits for pregnancy checks, vaccinations, and follow-up treatments. All records updated in real time.', icon: '💉', color: 'border-l-rose-400' },
  { time: '5:30 PM', event: 'Evening Milking', desc: 'Second milking session of the day. Total daily yield is calculated and the day\'s milk report is generated automatically.', icon: '🌙', color: 'border-l-indigo-400' },
  { time: '7:00 PM', event: 'Daily Reporting', desc: 'Manager reviews the day\'s ERP dashboard — milk totals, sick animals, worker attendance, feed consumption and costs.', icon: '📊', color: 'border-l-purple-400' },
];

const modules = [
  { icon: '🐄', name: 'Cow Management', desc: 'Digital profiles, lactation history, body weight logs and breeding records for every animal.', path: '/auth/login' },
  { icon: '🥛', name: 'Milk Records', desc: 'Session-wise yield capture, automated totals, trend analysis and milk quality tracking.', path: '/auth/login' },
  { icon: '💉', name: 'Health Module', desc: 'Veterinary visits, disease diagnosis, prescriptions, vaccination schedules and treatment costs.', path: '/auth/login' },
  { icon: '🌾', name: 'Feed Module', desc: 'Stock intake, breed-wise ration planning, daily distribution records and cost per litre metrics.', path: '/auth/login' },
  { icon: '👷', name: 'HR Module', desc: 'Worker attendance, leave management, task assignment and payroll calculation integration.', path: '/auth/login' },
  { icon: '📈', name: 'Finance Module', desc: 'Milk sale invoices, feed purchase bills, expense tracking and profit & loss by division.', path: '/auth/login' },
];

const techStack = [
  { layer: 'Frontend', tech: 'Next.js 15 + React + Tailwind CSS', icon: '⚛️' },
  { layer: 'Backend / API', tech: 'Supabase (PostgreSQL + Auth + Storage)', icon: '🗄️' },
  { layer: 'Edge Runtime', tech: 'Cloudflare Pages (global CDN)', icon: '☁️' },
  { layer: 'Auth', tech: 'JWT tokens with cookie-based session', icon: '🔒' },
  { layer: 'Reports', tech: 'Server-side Excel generation (xlsx)', icon: '📊' },
  { layer: 'Hosting', tech: 'Vercel / Cloudflare Pages', icon: '🚀' },
];

export default function OperationsPage() {
  return (
    <>
      <Navbar />

      {/* Hero */}
      <section className="relative pt-32 pb-20 bg-gradient-to-br from-[#142B45] via-[#1a3858] to-[#0f2035] overflow-hidden">
        <div className="absolute inset-0 opacity-[0.06]" style={{ backgroundImage: 'linear-gradient(#176B4A 1px, transparent 1px), linear-gradient(90deg, #176B4A 1px, transparent 1px)', backgroundSize: '50px 50px' }} />
        <div className="container mx-auto px-6 relative z-10 text-center max-w-3xl">
          <span className="inline-block bg-[#176B4A]/30 text-green-300 text-xs font-bold uppercase tracking-widest px-4 py-1.5 rounded-full mb-6">Farm Operations</span>
          <h1 className="text-5xl font-black text-white mb-6 leading-tight">A Day in the Life<br />of <span className="text-[#C5A45A]">HR Farms</span></h1>
          <p className="text-white/65 text-lg leading-relaxed">
            From pre-dawn milking to evening reports, every hour of our farm day is tracked, managed, and optimised through our integrated ERP platform.
          </p>
        </div>
      </section>

      {/* Daily schedule */}
      <section className="py-20 bg-[#F5F7FA]">
        <div className="container mx-auto px-6 max-w-3xl">
          <div className="text-center mb-14">
            <span className="inline-block bg-[#176B4A]/10 text-[#176B4A] text-xs font-bold uppercase tracking-widest px-4 py-1.5 rounded-full mb-4">Daily Schedule</span>
            <h2 className="text-4xl font-black text-[#142B45] mb-3">From sunrise to sunset</h2>
            <p className="text-gray-500">Our structured daily routine ensures no animal, task or record is ever missed.</p>
          </div>

          <div className="relative">
            {/* Vertical timeline line */}
            <div className="absolute left-8 top-0 bottom-0 w-0.5 bg-gradient-to-b from-[#176B4A] to-[#C5A45A]" />

            <div className="space-y-6">
              {schedule.map((item, i) => (
                <div key={i} className="flex gap-6 relative">
                  {/* Circle */}
                  <div className="flex-shrink-0 w-16 h-16 rounded-full bg-white border-2 border-[#176B4A]/20 flex items-center justify-center text-2xl shadow-sm z-10">
                    {item.icon}
                  </div>
                  <div className={`flex-1 bg-white rounded-2xl p-5 border-l-4 ${item.color} shadow-sm border border-gray-100`}>
                    <div className="flex items-center gap-3 mb-2">
                      <span className="text-[#C5A45A] font-black text-sm">{item.time}</span>
                      <h3 className="text-[#142B45] font-bold">{item.event}</h3>
                    </div>
                    <p className="text-gray-500 text-sm leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Module overview */}
      <section className="py-20 bg-white">
        <div className="container mx-auto px-6 max-w-5xl">
          <div className="text-center mb-14">
            <span className="inline-block bg-[#142B45]/8 text-[#142B45] text-xs font-bold uppercase tracking-widest px-4 py-1.5 rounded-full mb-4">Platform Modules</span>
            <h2 className="text-4xl font-black text-[#142B45] mb-3">Everything in one platform</h2>
            <p className="text-gray-500 max-w-lg mx-auto">Six integrated modules covering every aspect of farm management. All linked, all real-time.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {modules.map((m) => (
              <Link
                key={m.name}
                href={m.path}
                className="group p-6 rounded-2xl border border-gray-100 hover:border-[#176B4A]/40 hover:shadow-lg transition-all duration-200 hover:-translate-y-1"
              >
                <div className="text-3xl mb-4">{m.icon}</div>
                <h3 className="text-[#142B45] font-bold mb-2 group-hover:text-[#176B4A] transition-colors">{m.name}</h3>
                <p className="text-gray-500 text-sm leading-relaxed mb-4">{m.desc}</p>
                <span className="text-[#176B4A] text-xs font-semibold flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  Open in ERP →
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Tech stack */}
      <section className="py-20 bg-gradient-to-br from-[#142B45] to-[#0f2035]">
        <div className="container mx-auto px-6 max-w-4xl">
          <div className="text-center mb-14">
            <span className="inline-block bg-white/10 text-white/70 text-xs font-bold uppercase tracking-widest px-4 py-1.5 rounded-full mb-4">Technology</span>
            <h2 className="text-4xl font-black text-white mb-3">Built on modern technology</h2>
            <p className="text-white/50 max-w-lg mx-auto">Enterprise-grade tech stack designed for reliability, speed and scalability at any farm size.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {techStack.map((t) => (
              <div key={t.layer} className="bg-white/8 border border-white/10 rounded-2xl p-5 backdrop-blur-sm">
                <div className="text-2xl mb-3">{t.icon}</div>
                <div className="text-white/50 text-xs uppercase tracking-wider mb-1">{t.layer}</div>
                <div className="text-white font-semibold text-sm">{t.tech}</div>
              </div>
            ))}
          </div>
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
  title: 'Farm Operations | HR Farms',
  description: 'Daily operations at HR Farms — milking, feeding, health checks and reporting.',
  robots: 'index, follow',
};

export default function OperationsPage() {
  const schedule = [
    { time: '5:30 AM', event: 'Morning Milking', desc: 'All milking cows are milked individually. Yield recorded per session per cow via the ERP system.', icon: '🌅', color: 'border-l-amber-400' },
    { time: '7:00 AM', event: 'Feed Distribution', desc: 'Concentrate feed, green fodder and silage distributed based on the ration plan from the ERP feed module.', icon: '🌾', color: 'border-l-green-400' },
    { time: '9:00 AM', event: 'Health Inspection', desc: 'Daily walk-through by farm manager. Sick animals flagged; treatments recorded with medicine batch numbers.', icon: '🩺', color: 'border-l-blue-400' },
    { time: '12:00 PM', event: 'Afternoon Feed & Water', desc: 'Second feed round and water system check. Automatic waterers inspected daily.', icon: '💧', color: 'border-l-sky-400' },
    { time: '3:00 PM', event: 'Veterinary Rounds', desc: 'Scheduled vet visits for pregnancy checks, vaccinations, and follow-up treatments.', icon: '💉', color: 'border-l-rose-400' },
    { time: '5:30 PM', event: 'Evening Milking', desc: 'Second milking session. Total daily yield calculated and milk report generated automatically.', icon: '🌙', color: 'border-l-indigo-400' },
    { time: '7:00 PM', event: 'Daily Reporting', desc: "Manager reviews the day's ERP dashboard — milk totals, sick animals, worker attendance, feed costs.", icon: '📊', color: 'border-l-purple-400' },
  ];
  const modules = [
    { icon: '🐄', name: 'Cow Management', desc: 'Digital profiles, lactation history, body weight logs and breeding records for every animal.' },
    { icon: '🥛', name: 'Milk Records', desc: 'Session-wise yield capture, automated totals, trend analysis and milk quality tracking.' },
    { icon: '💉', name: 'Health Module', desc: 'Veterinary visits, disease diagnosis, prescriptions, vaccination schedules and treatment costs.' },
    { icon: '🌾', name: 'Feed Module', desc: 'Stock intake, breed-wise ration planning, daily distribution records and cost per litre metrics.' },
    { icon: '👷', name: 'HR Module', desc: 'Worker attendance, leave management, task assignment and payroll calculation integration.' },
    { icon: '📈', name: 'Finance Module', desc: 'Milk sale invoices, feed purchase bills, expense tracking and profit & loss by division.' },
  ];
  return (
    <>
      <Navbar />
      <section className="relative pt-32 pb-20 bg-gradient-to-br from-[#142B45] via-[#1a3858] to-[#0f2035] overflow-hidden">
        <div className="absolute inset-0 opacity-[0.06]" style={{ backgroundImage: 'linear-gradient(#176B4A 1px,transparent 1px),linear-gradient(90deg,#176B4A 1px,transparent 1px)', backgroundSize: '50px 50px' }} />
        <div className="container mx-auto px-6 relative z-10 text-center max-w-3xl">
          <span className="inline-block bg-[#176B4A]/30 text-green-300 text-xs font-bold uppercase tracking-widest px-4 py-1.5 rounded-full mb-6">Farm Operations</span>
          <h1 className="text-5xl font-black text-white mb-6 leading-tight">A Day in the Life of <span className="text-[#C5A45A]">HR Farms</span></h1>
          <p className="text-white/65 text-lg leading-relaxed">Every hour of our farm day is tracked and optimised through our integrated ERP platform.</p>
        </div>
      </section>
      <section className="py-20 bg-[#F5F7FA]">
        <div className="container mx-auto px-6 max-w-3xl">
          <div className="text-center mb-14">
            <span className="inline-block bg-[#176B4A]/10 text-[#176B4A] text-xs font-bold uppercase tracking-widest px-4 py-1.5 rounded-full mb-4">Daily Schedule</span>
            <h2 className="text-4xl font-black text-[#142B45] mb-3">From sunrise to sunset</h2>
          </div>
          <div className="relative">
            <div className="absolute left-8 top-0 bottom-0 w-0.5 bg-gradient-to-b from-[#176B4A] to-[#C5A45A]" />
            <div className="space-y-6">
              {schedule.map((item, i) => (
                <div key={i} className="flex gap-6 relative">
                  <div className="flex-shrink-0 w-16 h-16 rounded-full bg-white border-2 border-[#176B4A]/20 flex items-center justify-center text-2xl shadow-sm z-10">{item.icon}</div>
                  <div className={`flex-1 bg-white rounded-2xl p-5 border-l-4 ${item.color} shadow-sm border border-gray-100`}>
                    <div className="flex items-center gap-3 mb-2"><span className="text-[#C5A45A] font-black text-sm">{item.time}</span><h3 className="text-[#142B45] font-bold">{item.event}</h3></div>
                    <p className="text-gray-500 text-sm leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
      <section className="py-20 bg-white">
        <div className="container mx-auto px-6 max-w-5xl">
          <div className="text-center mb-14">
            <span className="inline-block bg-[#142B45]/8 text-[#142B45] text-xs font-bold uppercase tracking-widest px-4 py-1.5 rounded-full mb-4">Platform Modules</span>
            <h2 className="text-4xl font-black text-[#142B45] mb-3">Everything in one platform</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {modules.map((m) => (
              <Link key={m.name} href="/auth/login" className="group p-6 rounded-2xl border border-gray-100 hover:border-[#176B4A]/40 hover:shadow-lg transition-all duration-200 hover:-translate-y-1">
                <div className="text-3xl mb-4">{m.icon}</div>
                <h3 className="text-[#142B45] font-bold mb-2 group-hover:text-[#176B4A] transition-colors">{m.name}</h3>
                <p className="text-gray-500 text-sm leading-relaxed mb-4">{m.desc}</p>
                <span className="text-[#176B4A] text-xs font-semibold opacity-0 group-hover:opacity-100 transition-opacity">Open in ERP →</span>
              </Link>
            ))}
          </div>
        </div>
      </section>
      <Footer />
    </>
  );
}
>>>>>>> origin/feature/public-website
