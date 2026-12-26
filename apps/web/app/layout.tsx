import type { Metadata } from 'next';
import './globals.css';
import { AdminAuthProvider } from '@/components/auth/AdminAuth';
import { SITE_URL } from '@/lib/site';
import { InstallPrompt } from '@/components/marketing/InstallPrompt';

export const runtime = 'edge';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: './' },
  title: {
    default: 'HR Industries ERP',
    template: '%s | HR Industries',
  },
  description: 'Complete ERP platform for HR Farms, Poultry and Paper Industry',
  keywords: ['ERP', 'dairy', 'poultry', 'paper industry', 'accounting', 'HR Industries'],
  authors: [{ name: 'HR Industries' }],
  robots: 'index, follow',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon-192.png', apple: '/icon-192.png' },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body><AdminAuthProvider>{children}<InstallPrompt /></AdminAuthProvider></body>
    </html>
  );
}
