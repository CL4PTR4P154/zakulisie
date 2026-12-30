// The production build injects an immutable list of public application files.
// Never cache camera streams, user documents, URLs with tokens, or reports.
const BUILD = null; // injected by scripts/build-sw.mjs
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
  else if (event.data === 'GET_UPDATE_VERSION') event.ports?.[0]?.postMessage({version:BUILD.version, id:BUILD.id});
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
