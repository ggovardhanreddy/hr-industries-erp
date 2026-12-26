import type { Metadata } from 'next';
import { Navbar } from '@/components/marketing/Navbar';
import { Footer } from '@/components/marketing/Footer';
import { InstallOptions } from '@/components/marketing/InstallOptions';

export const metadata: Metadata = {
  title: 'Install the app | HR INDUSTRIES',
  description: 'Install HR INDUSTRIES on your phone, tablet or computer.',
};

export default function InstallPage() {
  return (
    <>
      <Navbar />
      <main className="max-w-2xl mx-auto px-4 py-16">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Install HR INDUSTRIES</h1>
        <p className="text-gray-600 mb-8">Use the same farm data on every device. Nothing is downloaded until you choose to install.</p>
        <InstallOptions />
      </main>
      <Footer />
    </>
  );
}
