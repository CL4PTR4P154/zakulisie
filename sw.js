// The production build injects an immutable list of public application files.
// Never cache camera streams, user documents, URLs with tokens, or reports.
const BUILD = {"id":"f0c69a302ffb4b8b720c","shell":"offline-shell-f0c69a302ffb4b8b720c.html","assets":["assets/PdfPlan-UgoZquft.js","assets/backstage-icon-180.png","assets/backstage-icon-192.png","assets/backstage-icon-32.png","assets/backstage-icon-512.png","assets/backstage-logo-mask.png","assets/backstage-section.ttf","assets/index-DDUf2jGo.css","assets/index-GB3C9SZc.js","assets/manrope.ttf","assets/pdf.worker.min-wgc6bjNh.mjs","assets/waves-dark.webp","assets/waves-light.webp","manifest.webmanifest","theme.js"]}; // injected by scripts/build-sw.mjs
const SCOPE = new URL(self.registration.scope);
const BASE = SCOPE.pathname;
const CACHE_PREFIX = `zakulisie-${BASE}-shell-`;
const CACHE = CACHE_PREFIX + BUILD.id;
const SHELL = BASE + BUILD.shell;
const ASSETS = new Set(BUILD.assets.map(path => BASE + path));

self.addEventListener('install', event => {
  const requests = [SHELL, ...ASSETS].map(path => new Request(new URL(path, SCOPE), { cache: 'reload' }));
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(requests)));
});
self.addEventListener('message', event => {
  if (event.data === 'ACTIVATE_UPDATE') self.skipWaiting();
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE)
    .map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== SCOPE.origin) return;
  const navigation = event.request.mode === 'navigate';
  const launch = navigation && (url.pathname === BASE || url.pathname === BASE + 'index.html');
  if (!launch && (navigation || url.search || event.request.headers.has('range') || !ASSETS.has(url.pathname))) return;
  const key = launch ? new URL(SHELL, SCOPE).href : event.request;
  event.respondWith(caches.open(CACHE).then(cache => cache.match(key))
    .catch(() => undefined).then(response => response || fetch(event.request)));
});
