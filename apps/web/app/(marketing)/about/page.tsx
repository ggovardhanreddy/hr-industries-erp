<<<<<<< HEAD
import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/marketing/Navbar";
import { Footer } from "@/components/marketing/Footer";

export const metadata: Metadata = {
  title: "About HR INDUSTIES | HR Farms",
  description: "Learn about HR INDUSTIES — our dairy farm, poultry division, paper industry and technology mission.",
  robots: "index, follow",
=======
import type { Metadata } from 'next';
import Link from 'next/link';
import { Navbar } from '@/components/marketing/Navbar';
import { Footer } from '@/components/marketing/Footer';

export const metadata: Metadata = {
  title: 'About HR INDUSTIES | HR Farms',
  description: 'Learn about HR INDUSTIES — our dairy farm, poultry division, paper industry and technology mission.',
  robots: 'index, follow',
>>>>>>> origin/feature/public-website
};

export default function AboutPage() {
  return (
    <>
      <Navbar />
      <section className="relative pt-32 pb-20 bg-gradient-to-br from-[#142B45] via-[#1a3858] to-[#0f2035] overflow-hidden">
<<<<<<< HEAD
        <div className="absolute inset-0 opacity-[0.06]" style={{ backgroundImage: "linear-gradient(#176B4A 1px,transparent 1px),linear-gradient(90deg,#176B4A 1px,transparent 1px)", backgroundSize: "50px 50px" }} />
=======
        <div className="absolute inset-0 opacity-[0.06]" style={{ backgroundImage: 'linear-gradient(#176B4A 1px,transparent 1px),linear-gradient(90deg,#176B4A 1px,transparent 1px)', backgroundSize: '50px 50px' }} />
>>>>>>> origin/feature/public-website
        <div className="container mx-auto px-6 relative z-10 text-center max-w-3xl">
          <span className="inline-block bg-[#C5A45A]/20 text-[#C5A45A] text-xs font-bold uppercase tracking-widest px-4 py-1.5 rounded-full mb-6">Our Story</span>
          <h1 className="text-5xl font-black text-white mb-6 leading-tight">About HR INDUSTIES</h1>
          <p className="text-white/65 text-lg leading-relaxed">HR INDUSTIES is a diversified agricultural and industrial enterprise rooted in sustainable farming. We combine decades of farming expertise with modern technology to build profitable, transparent operations.</p>
        </div>
      </section>
<<<<<<< HEAD

=======
>>>>>>> origin/feature/public-website
      <section className="py-20 bg-white">
        <div className="container mx-auto px-6 max-w-5xl">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <div>
              <span className="inline-block bg-[#176B4A]/10 text-[#176B4A] text-xs font-bold uppercase tracking-widest px-4 py-1.5 rounded-full mb-4">Our Mission</span>
              <h2 className="text-4xl font-black text-[#142B45] mb-6 leading-tight">Modernising Indian agriculture, one farm at a time</h2>
              <p className="text-gray-500 leading-relaxed mb-5">At HR INDUSTIES, traditional farming wisdom and modern technology are complementary strengths. Our ERP platform was born from our own experience managing hundreds of cattle, thousands of litres of milk, and dozens of workers.</p>
              <p className="text-gray-500 leading-relaxed">We built the tools we needed, and we operate them daily — a system forged in real farm work, not designed in a boardroom.</p>
            </div>
            <div className="grid grid-cols-2 gap-4">
<<<<<<< HEAD
              {[{ n: "15+", l: "Years Farming" }, { n: "500+", l: "Cattle Head" }, { n: "3", l: "Industry Divisions" }, { n: "50+", l: "Team Members" }].map((s) => (
=======
              {[{ n: '15+', l: 'Years Farming' }, { n: '500+', l: 'Cattle Head' }, { n: '3', l: 'Industry Divisions' }, { n: '50+', l: 'Team Members' }].map((s) => (
>>>>>>> origin/feature/public-website
                <div key={s.l} className="bg-[#F5F7FA] rounded-2xl p-6 text-center">
                  <div className="text-4xl font-black text-[#142B45] mb-1">{s.n}</div>
                  <div className="text-gray-500 text-sm">{s.l}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
<<<<<<< HEAD

=======
>>>>>>> origin/feature/public-website
      <section className="py-20 bg-[#F5F7FA]">
        <div className="container mx-auto px-6 max-w-5xl">
          <div className="text-center mb-14">
            <span className="inline-block bg-[#142B45]/8 text-[#142B45] text-xs font-bold uppercase tracking-widest px-4 py-1.5 rounded-full mb-4">Our Divisions</span>
            <h2 className="text-4xl font-black text-[#142B45] mb-3">Three pillars of HR INDUSTIES</h2>
<<<<<<< HEAD
            <p className="text-gray-500 max-w-lg mx-auto">Dairy, Poultry, and Paper — diverse operations unified by one digital platform.</p>
          </div>
          <div className="space-y-6">
            {[
              { icon: "🐄", name: "HR Dairy Farms", desc: "Our flagship dairy operation managing 500+ head of cattle across multiple breeds, producing premium fresh milk for local markets.", highlights: ["500+ cattle", "HF & Jersey breeds", "Daily 10,000+ litres"], color: "from-emerald-50 to-teal-50", border: "border-emerald-200", iconBg: "bg-emerald-100" },
              { icon: "🐔", name: "HR Poultry", desc: "Modern poultry operations with bio-secure housing, climate control, and disease management protocols.", highlights: ["Commercial broiler batches", "Bio-secure sheds", "Integrated feed management"], color: "from-amber-50 to-yellow-50", border: "border-amber-200", iconBg: "bg-amber-100" },
              { icon: "📄", name: "HR Paper Industry", desc: "Industrial-scale paper manufacturing leveraging sustainable raw materials and efficient machinery.", highlights: ["Industrial capacity", "Quality certifications", "Sustainable practices"], color: "from-sky-50 to-blue-50", border: "border-sky-200", iconBg: "bg-sky-100" },
            ].map((div) => (
              <div key={div.name} className={"bg-gradient-to-r " + div.color + " rounded-2xl p-8 border " + div.border}>
                <div className="flex flex-col md:flex-row gap-6 items-start">
                  <div className={"w-16 h-16 rounded-2xl " + div.iconBg + " flex items-center justify-center text-3xl flex-shrink-0"}>{div.icon}</div>
=======
          </div>
          <div className="space-y-6">
            {[
              { icon: '🐄', name: 'HR Dairy Farms', desc: 'Our flagship dairy operation managing 500+ head of cattle across multiple breeds, producing premium fresh milk for local markets.', highlights: ['500+ cattle', 'HF & Jersey breeds', 'Daily 10,000+ litres'], color: 'from-emerald-50 to-teal-50', border: 'border-emerald-200', iconBg: 'bg-emerald-100' },
              { icon: '🐔', name: 'HR Poultry', desc: 'Modern poultry operations with bio-secure housing, climate control, and disease management protocols.', highlights: ['Commercial broiler batches', 'Bio-secure sheds', 'Integrated feed management'], color: 'from-amber-50 to-yellow-50', border: 'border-amber-200', iconBg: 'bg-amber-100' },
              { icon: '📄', name: 'HR Paper Industry', desc: 'Industrial-scale paper manufacturing leveraging sustainable raw materials and efficient machinery.', highlights: ['Industrial capacity', 'Quality certifications', 'Sustainable practices'], color: 'from-sky-50 to-blue-50', border: 'border-sky-200', iconBg: 'bg-sky-100' },
            ].map((div) => (
              <div key={div.name} className={`bg-gradient-to-r ${div.color} rounded-2xl p-8 border ${div.border}`}>
                <div className="flex flex-col md:flex-row gap-6 items-start">
                  <div className={`w-16 h-16 rounded-2xl ${div.iconBg} flex items-center justify-center text-3xl flex-shrink-0`}>{div.icon}</div>
>>>>>>> origin/feature/public-website
                  <div className="flex-1">
                    <h3 className="text-[#142B45] font-black text-xl mb-2">{div.name}</h3>
                    <p className="text-gray-600 text-sm leading-relaxed mb-4">{div.desc}</p>
                    <div className="flex flex-wrap gap-2">
                      {div.highlights.map((h) => <span key={h} className="bg-white/60 text-[#142B45] text-xs font-medium px-3 py-1 rounded-full border border-white">✓ {h}</span>)}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
<<<<<<< HEAD

=======
>>>>>>> origin/feature/public-website
      <section className="py-20 bg-white">
        <div className="container mx-auto px-6 max-w-5xl">
          <div className="text-center mb-14">
            <span className="inline-block bg-[#176B4A]/10 text-[#176B4A] text-xs font-bold uppercase tracking-widest px-4 py-1.5 rounded-full mb-4">Our Values</span>
            <h2 className="text-4xl font-black text-[#142B45] mb-3">What we stand for</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {[
<<<<<<< HEAD
              { icon: "🌱", title: "Sustainable Farming", desc: "We practise responsible agriculture that supports the land, the animals, and the community for generations to come." },
              { icon: "💡", title: "Technology-First", desc: "From digital records to data analytics, we believe every farm decision should be backed by real-time information." },
              { icon: "🤝", title: "Community", desc: "We employ local workers, source locally where possible, and reinvest in the rural economy we are part of." },
              { icon: "⚖️", title: "Transparency", desc: "Complete financial and operational transparency across all divisions through our integrated ERP platform." },
=======
              { icon: '🌱', title: 'Sustainable Farming', desc: 'We practise responsible agriculture that supports the land, the animals, and the community for generations to come.' },
              { icon: '💡', title: 'Technology-First', desc: 'From digital records to data analytics, every farm decision should be backed by accurate, real-time information.' },
              { icon: '🤝', title: 'Community', desc: 'We employ local workers, source locally where possible, and reinvest in the rural economy we are part of.' },
              { icon: '⚖️', title: 'Transparency', desc: 'Complete financial and operational transparency across all divisions through our integrated ERP platform.' },
>>>>>>> origin/feature/public-website
            ].map((v) => (
              <div key={v.title} className="flex gap-5 p-6 rounded-2xl border border-gray-100 hover:border-[#176B4A]/30 hover:shadow-md transition-all">
                <div className="w-12 h-12 rounded-xl bg-[#F5F7FA] flex items-center justify-center text-2xl flex-shrink-0">{v.icon}</div>
                <div>
                  <h3 className="text-[#142B45] font-bold text-base mb-1">{v.title}</h3>
                  <p className="text-gray-500 text-sm leading-relaxed">{v.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
<<<<<<< HEAD

=======
>>>>>>> origin/feature/public-website
      <section className="py-16 bg-gradient-to-br from-[#142B45] to-[#0f2035]">
        <div className="container mx-auto px-6 text-center">
          <h2 className="text-3xl font-black text-white mb-4">Get in touch with us</h2>
          <p className="text-white/60 mb-8">We&apos;d love to hear from you.</p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/contact" className="inline-flex items-center gap-2 bg-[#176B4A] text-white font-semibold px-7 py-3.5 rounded-xl hover:bg-[#1a7d57] transition-all text-sm">Contact Us</Link>
            <Link href="/auth/login" className="inline-flex items-center gap-2 border border-white/25 text-white font-semibold px-7 py-3.5 rounded-xl hover:bg-white/10 transition-all text-sm">Login to ERP</Link>
          </div>
        </div>
      </section>
      <Footer />
    </>
  );
}
