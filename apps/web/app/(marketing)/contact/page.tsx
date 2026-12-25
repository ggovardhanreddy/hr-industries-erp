<<<<<<< HEAD
import type { Metadata } from 'next';
import { Navbar } from '@/components/marketing/Navbar';
import { Footer } from '@/components/marketing/Footer';

export const metadata: Metadata = {
  title: 'Contact Us | HR Farms',
  description: 'Get in touch with HR INDUSTIES — enquiries about our dairy, poultry, paper divisions or the ERP platform.',
  robots: 'index, follow',
};

const contactDetails = [
  {
    icon: '📍',
    label: 'Address',
    value: 'HR INDUSTIES, Nandyal District,\nAndhra Pradesh — 518 XXX, India',
    link: null,
  },
  {
    icon: '📞',
    label: 'Phone',
    value: '+91 98765 43210',
    link: 'tel:+919876543210',
  },
  {
    icon: '📧',
    label: 'Email',
    value: 'info@hrindusties.com',
    link: 'mailto:info@hrindusties.com',
  },
  {
    icon: '🕐',
    label: 'Office Hours',
    value: 'Monday – Saturday\n9:00 AM – 6:00 PM IST',
    link: null,
  },
];

const departments = [
  { icon: '🐄', name: 'Dairy Division', email: 'dairy@hrindusties.com' },
  { icon: '🐔', name: 'Poultry Division', email: 'poultry@hrindusties.com' },
  { icon: '📄', name: 'Paper Industry', email: 'paper@hrindusties.com' },
  { icon: '💻', name: 'ERP Support', email: 'erp@hrindusties.com' },
];

export default function ContactPage() {
  return (
    <>
      <Navbar />

      {/* Hero */}
      <section className="relative pt-32 pb-20 bg-gradient-to-br from-[#142B45] via-[#1a3858] to-[#0f2035] overflow-hidden">
        <div className="absolute inset-0 opacity-[0.06]" style={{ backgroundImage: 'linear-gradient(#176B4A 1px, transparent 1px), linear-gradient(90deg, #176B4A 1px, transparent 1px)', backgroundSize: '50px 50px' }} />
        <div className="absolute bottom-10 right-20 w-72 h-72 bg-[#C5A45A]/10 rounded-full blur-3xl" />
        <div className="container mx-auto px-6 relative z-10 text-center max-w-2xl">
          <span className="inline-block bg-[#176B4A]/30 text-green-300 text-xs font-bold uppercase tracking-widest px-4 py-1.5 rounded-full mb-6">Get in Touch</span>
          <h1 className="text-5xl font-black text-white mb-5 leading-tight">Contact HR INDUSTIES</h1>
          <p className="text-white/65 text-lg leading-relaxed">
            Whether you&apos;re interested in our products, need ERP support, or want to learn more about our farm — we&apos;re here to help.
          </p>
        </div>
      </section>

      {/* Contact grid */}
      <section className="py-20 bg-[#F5F7FA]">
        <div className="container mx-auto px-6 max-w-5xl">
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-10">
            {/* Left — info */}
            <div className="lg:col-span-2 space-y-6">
              <div>
                <h2 className="text-2xl font-black text-[#142B45] mb-2">Our details</h2>
                <p className="text-gray-500 text-sm leading-relaxed">Reach us via any of the channels below — we typically respond within one business day.</p>
              </div>

              {contactDetails.map((c) => (
                <div key={c.label} className="bg-white rounded-2xl p-5 border border-gray-100 flex items-start gap-4">
                  <div className="w-10 h-10 rounded-xl bg-[#F5F7FA] flex items-center justify-center text-xl flex-shrink-0">{c.icon}</div>
                  <div>
                    <div className="text-gray-400 text-xs uppercase tracking-wider mb-0.5">{c.label}</div>
                    {c.link ? (
                      <a href={c.link} className="text-[#142B45] font-semibold text-sm hover:text-[#176B4A] transition-colors whitespace-pre-line">
                        {c.value}
                      </a>
                    ) : (
                      <p className="text-[#142B45] font-semibold text-sm whitespace-pre-line">{c.value}</p>
                    )}
                  </div>
                </div>
              ))}

              {/* Departments */}
              <div className="bg-white rounded-2xl p-6 border border-gray-100">
                <h3 className="text-[#142B45] font-bold mb-4">Division contacts</h3>
                <div className="space-y-3">
                  {departments.map((d) => (
                    <div key={d.name} className="flex items-center gap-3">
                      <span className="text-xl">{d.icon}</span>
                      <div>
                        <div className="text-[#142B45] font-semibold text-sm">{d.name}</div>
                        <a href={`mailto:${d.email}`} className="text-gray-400 text-xs hover:text-[#176B4A] transition-colors">{d.email}</a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right — form */}
            <div className="lg:col-span-3">
              <div className="bg-white rounded-2xl p-8 border border-gray-100 shadow-sm">
                <h2 className="text-2xl font-black text-[#142B45] mb-2">Send us a message</h2>
                <p className="text-gray-500 text-sm mb-7">Fill in the form and we&apos;ll get back to you shortly.</p>

                <div className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">First Name</label>
                      <input
                        type="text"
                        placeholder="Ravi"
                        className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#176B4A] focus:ring-1 focus:ring-[#176B4A]/20 transition-all bg-gray-50 focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">Last Name</label>
                      <input
                        type="text"
                        placeholder="Kumar"
                        className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#176B4A] focus:ring-1 focus:ring-[#176B4A]/20 transition-all bg-gray-50 focus:bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">Phone Number</label>
                    <div className="flex">
                      <div className="flex items-center px-3 bg-gray-100 border border-r-0 border-gray-200 rounded-l-xl text-sm text-gray-500">+91</div>
                      <input
                        type="tel"
                        placeholder="98765 43210"
                        className="flex-1 border border-gray-200 rounded-r-xl px-4 py-3 text-sm focus:outline-none focus:border-[#176B4A] focus:ring-1 focus:ring-[#176B4A]/20 transition-all bg-gray-50 focus:bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">Email Address</label>
                    <input
                      type="email"
                      placeholder="ravi@example.com"
                      className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#176B4A] focus:ring-1 focus:ring-[#176B4A]/20 transition-all bg-gray-50 focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">Subject</label>
                    <select className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#176B4A] transition-all bg-gray-50 focus:bg-white text-gray-700">
                      <option value="">Select a topic...</option>
                      <option>ERP Platform Inquiry</option>
                      <option>Dairy Products</option>
                      <option>Poultry Products</option>
                      <option>Paper Industry</option>
                      <option>Partnerships</option>
                      <option>Other</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">Your Message</label>
                    <textarea
                      rows={4}
                      placeholder="Tell us about your farm or enquiry..."
                      className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#176B4A] focus:ring-1 focus:ring-[#176B4A]/20 transition-all bg-gray-50 focus:bg-white resize-none"
                    />
                  </div>

                  <button
                    type="button"
                    className="w-full bg-[#142B45] hover:bg-[#1a3858] text-white font-bold py-3.5 rounded-xl transition-all duration-200 hover:shadow-lg text-sm flex items-center justify-center gap-2"
                  >
                    Send Message
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                    </svg>
                  </button>

                  <p className="text-gray-400 text-xs text-center">We will respond within 1–2 business days.</p>
                </div>
              </div>

              {/* Map placeholder */}
              <div className="mt-5 bg-gradient-to-br from-[#142B45] to-[#1a3858] rounded-2xl p-6 border border-[#142B45]/20 overflow-hidden relative">
                <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'linear-gradient(#176B4A 1px, transparent 1px), linear-gradient(90deg, #176B4A 1px, transparent 1px)', backgroundSize: '30px 30px' }} />
                <div className="relative z-10 flex items-center gap-4">
                  <div className="text-4xl">📍</div>
                  <div>
                    <div className="text-white font-bold mb-0.5">HR INDUSTIES</div>
                    <div className="text-white/60 text-sm">Nandyal District, Andhra Pradesh, India</div>
                    <a
                      href="https://maps.google.com/?q=Nandyal,Andhra Pradesh,India"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#C5A45A] text-xs font-semibold mt-2 hover:underline"
                    >
                      Open in Google Maps →
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </>
  );
}
=======
import type { Metadata } from 'next';
import { Navbar } from '@/components/marketing/Navbar';
import { Footer } from '@/components/marketing/Footer';

export const metadata: Metadata = {
  title: 'Contact Us | HR Farms',
  description: 'Get in touch with HR INDUSTIES — enquiries about our farm or ERP platform.',
  robots: 'index, follow',
};

export default function ContactPage() {
  const contactDetails = [
    { icon: '📍', label: 'Address', value: 'HR INDUSTIES, Nandyal District,\nAndhra Pradesh — 518 XXX, India', link: null },
    { icon: '📞', label: 'Phone', value: '+91 98765 43210', link: 'tel:+919876543210' },
    { icon: '📧', label: 'Email', value: 'info@hrindusties.com', link: 'mailto:info@hrindusties.com' },
    { icon: '🕐', label: 'Office Hours', value: 'Monday – Saturday\n9:00 AM – 6:00 PM IST', link: null },
  ];
  const departments = [
    { icon: '🐄', name: 'Dairy Division', email: 'dairy@hrindusties.com' },
    { icon: '🐔', name: 'Poultry Division', email: 'poultry@hrindusties.com' },
    { icon: '📄', name: 'Paper Industry', email: 'paper@hrindusties.com' },
    { icon: '💻', name: 'ERP Support', email: 'erp@hrindusties.com' },
  ];
  return (
    <>
      <Navbar />
      <section className="relative pt-32 pb-20 bg-gradient-to-br from-[#142B45] via-[#1a3858] to-[#0f2035] overflow-hidden">
        <div className="absolute inset-0 opacity-[0.06]" style={{ backgroundImage: 'linear-gradient(#176B4A 1px,transparent 1px),linear-gradient(90deg,#176B4A 1px,transparent 1px)', backgroundSize: '50px 50px' }} />
        <div className="container mx-auto px-6 relative z-10 text-center max-w-2xl">
          <span className="inline-block bg-[#176B4A]/30 text-green-300 text-xs font-bold uppercase tracking-widest px-4 py-1.5 rounded-full mb-6">Get in Touch</span>
          <h1 className="text-5xl font-black text-white mb-5 leading-tight">Contact HR INDUSTIES</h1>
          <p className="text-white/65 text-lg leading-relaxed">Whether you&apos;re interested in our products, need ERP support, or want to learn more — we&apos;re here to help.</p>
        </div>
      </section>
      <section className="py-20 bg-[#F5F7FA]">
        <div className="container mx-auto px-6 max-w-5xl">
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-10">
            <div className="lg:col-span-2 space-y-5">
              <div><h2 className="text-2xl font-black text-[#142B45] mb-2">Our details</h2><p className="text-gray-500 text-sm">We typically respond within one business day.</p></div>
              {contactDetails.map((c) => (
                <div key={c.label} className="bg-white rounded-2xl p-5 border border-gray-100 flex items-start gap-4">
                  <div className="w-10 h-10 rounded-xl bg-[#F5F7FA] flex items-center justify-center text-xl flex-shrink-0">{c.icon}</div>
                  <div>
                    <div className="text-gray-400 text-xs uppercase tracking-wider mb-0.5">{c.label}</div>
                    {c.link ? <a href={c.link} className="text-[#142B45] font-semibold text-sm hover:text-[#176B4A] transition-colors whitespace-pre-line">{c.value}</a> : <p className="text-[#142B45] font-semibold text-sm whitespace-pre-line">{c.value}</p>}
                  </div>
                </div>
              ))}
              <div className="bg-white rounded-2xl p-6 border border-gray-100">
                <h3 className="text-[#142B45] font-bold mb-4">Division contacts</h3>
                <div className="space-y-3">
                  {departments.map((d) => (
                    <div key={d.name} className="flex items-center gap-3">
                      <span className="text-xl">{d.icon}</span>
                      <div><div className="text-[#142B45] font-semibold text-sm">{d.name}</div><a href={`mailto:${d.email}`} className="text-gray-400 text-xs hover:text-[#176B4A] transition-colors">{d.email}</a></div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="lg:col-span-3">
              <div className="bg-white rounded-2xl p-8 border border-gray-100 shadow-sm">
                <h2 className="text-2xl font-black text-[#142B45] mb-2">Send us a message</h2>
                <p className="text-gray-500 text-sm mb-7">Fill in the form and we&apos;ll get back to you shortly.</p>
                <div className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div><label className="block text-sm font-medium text-gray-700 mb-1.5">First Name</label><input type="text" placeholder="Ravi" className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#176B4A] transition-all bg-gray-50 focus:bg-white" /></div>
                    <div><label className="block text-sm font-medium text-gray-700 mb-1.5">Last Name</label><input type="text" placeholder="Kumar" className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#176B4A] transition-all bg-gray-50 focus:bg-white" /></div>
                  </div>
                  <div><label className="block text-sm font-medium text-gray-700 mb-1.5">Phone Number</label><div className="flex"><div className="flex items-center px-3 bg-gray-100 border border-r-0 border-gray-200 rounded-l-xl text-sm text-gray-500">+91</div><input type="tel" placeholder="98765 43210" className="flex-1 border border-gray-200 rounded-r-xl px-4 py-3 text-sm focus:outline-none focus:border-[#176B4A] transition-all bg-gray-50 focus:bg-white" /></div></div>
                  <div><label className="block text-sm font-medium text-gray-700 mb-1.5">Email Address</label><input type="email" placeholder="ravi@example.com" className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#176B4A] transition-all bg-gray-50 focus:bg-white" /></div>
                  <div><label className="block text-sm font-medium text-gray-700 mb-1.5">Your Message</label><textarea rows={4} placeholder="Tell us about your farm or enquiry..." className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#176B4A] transition-all bg-gray-50 focus:bg-white resize-none" /></div>
                  <button type="button" className="w-full bg-[#142B45] hover:bg-[#1a3858] text-white font-bold py-3.5 rounded-xl transition-all text-sm flex items-center justify-center gap-2">
                    Send Message
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
                  </button>
                  <p className="text-gray-400 text-xs text-center">We will respond within 1–2 business days.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      <Footer />
    </>
  );
}
>>>>>>> origin/feature/public-website
