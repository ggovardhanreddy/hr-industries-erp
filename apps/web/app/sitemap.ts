import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

// Public marketing pages only. ERP pages are not listed.
export default function sitemap(): MetadataRoute.Sitemap {
  return ['/', '/about', '/farm', '/operations', '/contact', '/install'].map((p) => ({
    url: `${SITE_URL}${p === '/' ? '' : p}`,
    changeFrequency: 'monthly',
    priority: p === '/' ? 1 : 0.7,
  }));
}
