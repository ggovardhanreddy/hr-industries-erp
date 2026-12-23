

import { setupDevPlatform } from '@cloudflare/next-on-pages/next-dev';

// Setup Cloudflare dev platform in development
if (process.env.NODE_ENV === 'development') {
  await setupDevPlatform();
}

const nextConfig = {
  transpilePackages: ['@hr-industries/types'],
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
        pathname: '/storage/v1/object/**',
      },
    ],
    // Required for Cloudflare Pages
    unoptimized: true,
  },
  experimental: {
    serverActions: {
      allowedOrigins: ['localhost:3000', '*.pages.dev'],
    },
  },
};

export default nextConfig;
