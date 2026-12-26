// Minimal service worker: makes the site installable. It deliberately caches NOTHING,
// so farm data is always live and never stale.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
