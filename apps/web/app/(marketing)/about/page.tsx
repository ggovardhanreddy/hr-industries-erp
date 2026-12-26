import type { Metadata } from 'next';
import { Navbar } from '@/components/marketing/Navbar';
import { Footer } from '@/components/marketing/Footer';
import { Hero, Introduction, FounderProfile, Heritage, Divisions, VisionMission, CoreValues, FounderMessage, Closing } from '@/components/about/Sections';
import { BusinessModules } from '@/components/about/BusinessModules';
import { CinematicHero } from '@/components/visual/CinematicHero';
import { BusinessShowcase } from '@/components/visual/BusinessShowcase';
import { Timeline } from '@/components/about/Timeline';

export const metadata: Metadata = {
  title: 'About HR Group of Companies | Founder G. Hemanth Kumar Reddy',
  description: 'HR Group of Companies, founded in 2021 by G. Hemanth Kumar Reddy: HR Poultry, HR Paper Distribution and HR Sheep Farms. Our story, founder, family heritage, vision and values.',
  robots: 'index, follow',
  openGraph: {
    title: 'About HR Group of Companies',
    description: 'Building Businesses. Creating Opportunities. Growing Together.',
    type: 'website',
  },
};

export default function AboutPage() {
  return (
    <>
      <Navbar />
      <main>
        <CinematicHero />
        <BusinessShowcase />
        <BusinessModules />
        <Hero />
        <Introduction />
        <FounderProfile />
        <Heritage />
        <Timeline />
        <Divisions />
        <VisionMission />
        <CoreValues />
        <FounderMessage />
        <Closing />
      </main>
      <Footer />
    </>
  );
}
