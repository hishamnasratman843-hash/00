const CACHE = 'act-site-v2';
const FILES = ['./', './index.html', './manifest.webmanifest', './assets/logo-192.png', './assets/logo.png', './assets/shot-home.png', './assets/shot-desktop.png', './assets/shot-pos.png', './assets/shot-more.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('act-site-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r).catch(() => caches.match(r, { ignoreSearch: true }).then(hit => hit || Response.error())));
});
