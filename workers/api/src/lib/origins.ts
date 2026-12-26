/** Browser origins allowed to call the API (CORS) and to send cookie-authenticated writes (CSRF origin check). */
export const ALLOWED_ORIGINS = [
  'https://hrgroups.dev',
  'https://www.hrgroups.dev',
  'https://hrgroups.reddivaripalli.com',
  'https://hrgroups.pages.dev',
  'http://localhost:3000',
  'http://localhost:3001',
  'http://localhost:3002',
];

/** Cloudflare Pages preview deployments (<hash>.hrgroups.pages.dev). */
export const isAllowedOrigin = (origin: string): boolean =>
  ALLOWED_ORIGINS.includes(origin) || /^https:\/\/[a-z0-9-]+\.hrgroups\.pages\.dev$/.test(origin);
