// Cache only the public app shell. Never cache camera URLs, documents, authentication or reports.
const BASE = new URL(self.registration.scope).pathname;
const CACHE_PREFIX = `zakulisie-${BASE}-shell-`;
const CACHE = `${CACHE_PREFIX}v12`;
const SHELL = ['', 'index.html', 'theme.js', 'manifest.webmanifest', 'assets/backstage-icon-32.png', 'assets/backstage-icon-180.png', 'assets/backstage-icon-192.png', 'assets/backstage-icon-512.png', 'assets/backstage-logo-mask.png', 'assets/backstage-section.ttf'].map(path => BASE + path);
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)));
});
self.addEventListener('message', event => { if (event.data === 'ACTIVATE_UPDATE') self.skipWaiting(); });
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || url.search || !url.pathname.startsWith(BASE)) return;
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).catch(() => caches.match(BASE + 'index.html')));
  } else if (url.pathname.startsWith(BASE + 'assets/') || SHELL.includes(url.pathname)) {
    event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request).then(response => {
      if (response.ok) { const copy = response.clone(); caches.open(CACHE).then(cache => cache.put(event.request, copy)); }
      return response;
    })));
  }
});
