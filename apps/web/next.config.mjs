
const nextConfig = {
  transpilePackages: ['@hr-industries/types'],
  images: {
    // Required for Cloudflare Pages
    unoptimized: true,
  },
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || 'https://hrgroups-api.govardhan-reddy-g-94.workers.dev',
  },
  experimental: {
    serverActions: {
      allowedOrigins: ['localhost:3000', '*.pages.dev'],
    },
  },
};

export default nextConfig;
