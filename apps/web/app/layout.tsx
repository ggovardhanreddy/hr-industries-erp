import type { Metadata } from 'next';
import './globals.css';
import { AdminAuthProvider } from '@/components/auth/AdminAuth';

export const runtime = 'edge';

export const metadata: Metadata = {
  title: {
    default: 'HR Industries ERP',
    template: '%s | HR Industries',
  },
  description: 'Complete ERP platform for HR Farms, Poultry and Paper Industry',
  keywords: ['ERP', 'dairy', 'poultry', 'paper industry', 'accounting', 'HR Industries'],
  authors: [{ name: 'HR Industries' }],
  robots: 'index, follow',
  manifest: '/manifest.webmanifest',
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
      <body><AdminAuthProvider>{children}</AdminAuthProvider></body>
    </html>
  );
}
