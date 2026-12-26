/** Canonical public URL of the website. Set NEXT_PUBLIC_SITE_URL at build time; defaults to the current live address. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://hrgroups.pages.dev').replace(/\/+$/, '');
