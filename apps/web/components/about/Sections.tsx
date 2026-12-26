import Link from 'next/link';
import { Handshake, ShieldCheck, Award, Target, Lightbulb, Leaf, ExternalLink } from 'lucide-react';
import { PhotoSlot } from './PhotoSlot';
import {
  aboutPhotos, company, story, founderProfile, heritage, divisions, vision, mission, values, founderMessage, closing,
} from '@/lib/aboutContent';

const NAVY = 'text-[#142B45]';
const Eyebrow = ({ children, dark = false }: { children: React.ReactNode; dark?: boolean }) => (
  <span className={`inline-block text-xs font-bold uppercase tracking-[0.2em] mb-4 ${dark ? 'text-[#C5A45A]' : 'text-[#9a7d36]'}`}>{children}</span>
);
const GoldRule = () => <div className="h-px w-16 bg-[#C5A45A] mb-6" aria-hidden="true" />;

export function Hero() {
  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-[#0f2035] via-[#142B45] to-[#1a3858] pt-28 pb-16 lg:pt-36 lg:pb-24">
      <div className="absolute inset-0 opacity-[0.05]" style={{ backgroundImage: 'linear-gradient(#C5A45A 1px,transparent 1px),linear-gradient(90deg,#C5A45A 1px,transparent 1px)', backgroundSize: '56px 56px' }} aria-hidden="true" />
      <div className="container mx-auto px-6 relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center max-w-7xl">
        <div className="lg:col-span-7 order-2 lg:order-1">
          <Eyebrow dark>About HR Group of Companies</Eyebrow>
          <h1 className="font-serif text-4xl sm:text-5xl xl:text-6xl font-bold text-white leading-[1.1] mb-6">{company.tagline}</h1>
          <GoldRule />
          <p className="text-white/70 text-lg leading-relaxed max-w-xl mb-8">
            {company.name} is a diversified business group founded in 2021 by {company.founder}. Our journey began with poultry and has grown into commercial paper distribution and livestock farming.
          </p>
          <div className="inline-flex items-center gap-3 border border-[#C5A45A]/40 rounded-full px-5 py-2 mb-8">
            <span className="w-2 h-2 rounded-full bg-[#C5A45A]" aria-hidden="true" />
            <span className="text-sm text-white/80 tracking-wide">Established {company.established}</span>
          </div>
          <div className="flex flex-wrap gap-4">
            <a href="#divisions" className="px-6 py-3 rounded-lg bg-[#C5A45A] text-[#142B45] font-semibold hover:bg-[#d4b46a] transition-colors">Explore Our Businesses</a>
            <a href="#founder" className="px-6 py-3 rounded-lg border border-white/30 text-white font-semibold hover:bg-white/10 transition-colors">Meet Our Founder</a>
          </div>
        </div>
        <div className="lg:col-span-5 order-1 lg:order-2 w-full max-w-md mx-auto lg:max-w-none">
          <div className="relative">
            <div className="absolute -inset-3 border border-[#C5A45A]/50 rounded-2xl translate-x-3 translate-y-3" aria-hidden="true" />
            <div className="relative aspect-[4/5] rounded-2xl overflow-hidden border-2 border-[#C5A45A] shadow-2xl">
              <PhotoSlot src={aboutPhotos.founder} alt={`Portrait of ${company.founder}`} label="Founder portrait" variant="portrait" priority />
            </div>
          </div>
          <div className="mt-8 text-center lg:text-left">
            <p className="font-serif text-xl text-white">Mr. {company.founder}</p>
            <p className="text-sm text-[#C5A45A] tracking-wide">{company.founderTitle}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Introduction() {
  return (
    <section className="py-20 bg-white" aria-labelledby="story-heading">
      <div className="container mx-auto px-6 max-w-4xl">
        <Eyebrow>Our Story</Eyebrow>
        <h2 id="story-heading" className={`font-serif text-3xl sm:text-4xl font-bold ${NAVY} mb-6`}>A diversified group, built with a long-term view</h2>
        <GoldRule />
        <div className="space-y-5 text-gray-600 leading-relaxed text-lg">
          {story.map((p) => <p key={p.slice(0, 24)}>{p}</p>)}
        </div>
        <p className={`mt-10 font-serif italic text-xl ${NAVY} border-l-4 border-[#C5A45A] pl-5`}>{company.philosophy}</p>
      </div>
    </section>
  );
}

export function FounderProfile() {
  return (
    <section id="founder" className="py-20 bg-[#F5F7FA] scroll-mt-20" aria-labelledby="founder-heading">
      <div className="container mx-auto px-6 max-w-7xl grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <div className="lg:col-span-7">
          <Eyebrow>Our Founder</Eyebrow>
          <h2 id="founder-heading" className={`font-serif text-3xl sm:text-4xl font-bold ${NAVY} mb-2`}>G. Hemanth Kumar Reddy</h2>
          <p className="text-[#9a7d36] font-medium mb-6">Founder &amp; Entrepreneur</p>
          <GoldRule />
          <div className="space-y-5 text-gray-600 leading-relaxed">
            {founderProfile.intro.map((p) => <p key={p.slice(0, 24)}>{p}</p>)}
          </div>
          <h3 className={`font-serif text-xl font-bold ${NAVY} mt-10 mb-4`}>Professional background</h3>
          <ul className="grid sm:grid-cols-2 gap-x-6 gap-y-2 text-gray-600">
            {founderProfile.areas.map((a) => (
              <li key={a} className="flex gap-3"><span className="mt-2 w-1.5 h-1.5 rounded-full bg-[#C5A45A] flex-shrink-0" aria-hidden="true" />{a}</li>
            ))}
          </ul>
          <p className="text-gray-600 mt-5">{founderProfile.advisory}</p>
          <h3 className={`font-serif text-xl font-bold ${NAVY} mt-10 mb-4`}>From IT professional to entrepreneur</h3>
          <div className="space-y-5 text-gray-600 leading-relaxed">
            {founderProfile.journey.map((p) => <p key={p.slice(0, 24)}>{p}</p>)}
          </div>
        </div>
        <div className="lg:col-span-5 w-full max-w-md mx-auto lg:max-w-none lg:sticky lg:top-24">
          <div className="relative aspect-[4/5] rounded-2xl overflow-hidden border border-[#C5A45A]/60 shadow-xl">
            <PhotoSlot src={aboutPhotos.founder} alt={`${company.founder}, founder of ${company.name}`} label="Founder portrait" variant="portrait" />
          </div>
          <p className="mt-4 text-center text-sm text-gray-500">{company.founder} &middot; {company.founderTitle}</p>
        </div>
      </div>
    </section>
  );
}

export function Heritage() {
  return (
    <section id="heritage" className="py-20 bg-[#142B45] scroll-mt-20" aria-labelledby="heritage-heading">
      <div className="container mx-auto px-6 max-w-6xl">
        <div className="max-w-3xl mb-12">
          <Eyebrow dark>Family Heritage and Legacy</Eyebrow>
          <h2 id="heritage-heading" className="font-serif text-3xl sm:text-4xl font-bold text-white mb-4">{heritage.heading}</h2>
          <GoldRule />
          <div className="space-y-5 text-white/70 leading-relaxed">
            {heritage.paragraphs.map((p) => <p key={p.slice(0, 24)}>{p}</p>)}
          </div>
          <a href={company.heritageSite} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 mt-6 text-[#C5A45A] hover:text-[#d4b46a] underline underline-offset-4">
            Learn about Reddivaripalli <ExternalLink className="w-4 h-4" aria-hidden="true" />
          </a>
        </div>

        <h3 className="text-white/60 text-xs font-bold uppercase tracking-[0.2em] mb-6">Three generations</h3>
        <ol className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          {heritage.lineage.map((p, i) => (
            <li key={p.name} className="relative rounded-xl border border-[#C5A45A]/40 bg-white/5 p-6">
              <span className="text-xs uppercase tracking-widest text-[#C5A45A]">{p.relation}</span>
              <p className="font-serif text-lg text-white mt-2">{p.name}</p>
              {p.note && <p className="text-sm text-white/60 mt-1">{p.note}</p>}
              {i < heritage.lineage.length - 1 && <span className="hidden md:block absolute top-1/2 -right-5 w-4 h-px bg-[#C5A45A]" aria-hidden="true" />}
            </li>
          ))}
        </ol>

        <h3 className="text-white/60 text-xs font-bold uppercase tracking-[0.2em] mb-4">Family photographs</h3>
        {aboutPhotos.heritage.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/20 p-8 text-center text-white/50 text-sm">
            Family photographs and verified historical details will be added here.
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {aboutPhotos.heritage.map((h) => (
              <figure key={h.src}>
                <div className="relative aspect-[4/3] rounded-lg overflow-hidden"><PhotoSlot src={h.src} alt={h.caption} label="Family photograph" /></div>
                <figcaption className="text-xs text-white/60 mt-2">{h.caption}</figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function Divisions() {
  return (
    <section id="divisions" className="py-20 bg-white scroll-mt-20" aria-labelledby="divisions-heading">
      <div className="container mx-auto px-6 max-w-7xl">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <Eyebrow>Our Business Divisions</Eyebrow>
          <h2 id="divisions-heading" className={`font-serif text-3xl sm:text-4xl font-bold ${NAVY} mb-3`}>Independent businesses, one standard</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {divisions.map((d) => (
            <article key={d.id} id={d.id} className="group rounded-2xl overflow-hidden border border-gray-200 bg-white shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 scroll-mt-24">
              <div className="relative h-52 overflow-hidden">
                {d.photoKey ? (
                  <PhotoSlot src={aboutPhotos[d.photoKey]} alt={`${d.name} operations`} label={d.name} className="group-hover:scale-105 transition-transform duration-500" />
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-[#1a3858] to-[#0f2035] flex items-center justify-center text-[#C5A45A]/70 text-xs tracking-widest uppercase">Opportunities ahead</div>
                )}
                <span className="absolute top-4 left-4 bg-[#142B45]/90 text-[#C5A45A] text-xs font-bold px-3 py-1 rounded-full">Division {d.number}</span>
              </div>
              <div className="p-7">
                <p className="text-xs uppercase tracking-widest text-[#9a7d36] mb-1">{d.industry}{d.established ? ` · Est. ${d.established}` : ''}</p>
                <h3 className={`font-serif text-2xl font-bold ${NAVY} mb-3`}>{d.name}</h3>
                <p className="text-gray-600 leading-relaxed mb-4">{d.summary}</p>
                {d.activities.length > 0 && (
                  <ul className="flex flex-wrap gap-2">
                    {d.activities.map((a) => <li key={a} className="text-xs text-[#142B45] bg-[#F5F7FA] border border-gray-200 rounded-full px-3 py-1">{a}</li>)}
                  </ul>
                )}
                {!d.live && <p className="text-xs text-gray-400 mt-2">These ventures have not launched. No future business names are announced.</p>}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function VisionMission() {
  return (
    <section className="py-20 bg-[#F5F7FA]" aria-labelledby="vision-heading">
      <div className="container mx-auto px-6 max-w-6xl grid grid-cols-1 lg:grid-cols-2 gap-12">
        <div>
          <Eyebrow>Our Vision</Eyebrow>
          <h2 id="vision-heading" className={`font-serif text-3xl font-bold ${NAVY} mb-4`}>Respected. Diversified. Enduring.</h2>
          <GoldRule />
          <p className="text-gray-600 leading-relaxed mb-5">{vision}</p>
          <p className="text-gray-600 leading-relaxed">Our ambition extends beyond individual business success. We aim to establish an organization that continues to grow, evolve and create opportunities over generations.</p>
        </div>
        <div>
          <Eyebrow>Our Mission</Eyebrow>
          <h2 className={`font-serif text-3xl font-bold ${NAVY} mb-4`}>Reliable and sustainable operations</h2>
          <GoldRule />
          <ol className="space-y-3">
            {mission.map((m, i) => (
              <li key={m} className="flex gap-4 text-gray-600">
                <span className="flex-shrink-0 w-7 h-7 rounded-full bg-[#142B45] text-[#C5A45A] text-xs font-bold flex items-center justify-center" aria-hidden="true">{i + 1}</span>
                <span className="pt-0.5">{m}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

const ICONS = { trust: Handshake, integrity: ShieldCheck, quality: Award, commitment: Target, innovation: Lightbulb, sustainability: Leaf };

export function CoreValues() {
  return (
    <section className="py-20 bg-white" aria-labelledby="values-heading">
      <div className="container mx-auto px-6 max-w-6xl">
        <div className="text-center mb-12">
          <Eyebrow>Our Core Values</Eyebrow>
          <h2 id="values-heading" className={`font-serif text-3xl sm:text-4xl font-bold ${NAVY}`}>What we stand for</h2>
        </div>
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {values.map((v) => {
            const Icon = ICONS[v.key];
            return (
              <li key={v.key} className="rounded-xl border border-gray-200 p-7 hover:border-[#C5A45A] hover:shadow-lg transition-all">
                <span className="w-12 h-12 rounded-full bg-[#142B45] flex items-center justify-center mb-4"><Icon className="w-6 h-6 text-[#C5A45A]" aria-hidden="true" /></span>
                <h3 className={`font-serif text-lg font-bold uppercase tracking-wide ${NAVY} mb-2`}>{v.title}</h3>
                <p className="text-gray-600 text-sm leading-relaxed">{v.text}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export function FounderMessage() {
  return (
    <section className="py-20 bg-gradient-to-br from-[#0f2035] via-[#142B45] to-[#1a3858]" aria-labelledby="message-heading">
      <div className="container mx-auto px-6 max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-4 w-full max-w-xs mx-auto lg:max-w-none">
          <div className="relative aspect-[4/5] rounded-2xl overflow-hidden border-2 border-[#C5A45A]">
            <PhotoSlot src={aboutPhotos.founder} alt={`${company.founder}`} label="Founder portrait" variant="portrait" />
          </div>
        </div>
        <div className="lg:col-span-8">
          <Eyebrow dark>Founder&rsquo;s Message</Eyebrow>
          <h2 id="message-heading" className="sr-only">Message from the founder</h2>
          <blockquote className="space-y-4 text-white/80 text-lg leading-relaxed font-serif border-l-4 border-[#C5A45A] pl-6">
            {founderMessage.map((p) => <p key={p.slice(0, 24)}>{p}</p>)}
          </blockquote>
          <p className="mt-8 font-serif text-xl text-white">{company.founder}</p>
          <p className="text-sm text-[#C5A45A]">{company.founderTitle}</p>
        </div>
      </div>
    </section>
  );
}

export function Closing() {
  return (
    <section className="py-24 bg-white text-center" aria-labelledby="closing-heading">
      <div className="container mx-auto px-6 max-w-3xl">
        <h2 id="closing-heading" className={`font-serif text-4xl font-bold ${NAVY} mb-6`}>{closing.heading}</h2>
        <div className="mx-auto h-px w-16 bg-[#C5A45A] mb-8" aria-hidden="true" />
        <div className="space-y-5 text-gray-600 text-lg leading-relaxed">
          {closing.paragraphs.map((p) => <p key={p.slice(0, 24)}>{p}</p>)}
        </div>
        <p className={`mt-10 font-serif text-lg font-bold tracking-widest ${NAVY}`}>HR GROUP OF COMPANIES</p>
        <p className="text-sm text-[#9a7d36] italic mt-1">{company.philosophy}</p>
        <Link href="/contact" className="inline-block mt-8 px-6 py-3 rounded-lg bg-[#142B45] text-white font-semibold hover:bg-[#1a3858] transition-colors">Contact us</Link>
      </div>
    </section>
  );
}
