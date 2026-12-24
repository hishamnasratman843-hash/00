const CACHE_NAME = 'act-manager-v72-access-20261220-secure1';
const APP_SHELL = ['./', './index.html', './style.css', './script.js', './act-security.js', './act-layout.js', './act-layout.css', './fix-activation.js', './customer-contact.js', './act-control-config.js', './i18n-en.js', './pwa-install.js', './act-pro.js', './act-fixes.js', './act-fixes.css', './act-maint.js', './act-maint.css', './act-theme.css', './act-access.js', './act-stolen.js', './act-training.js', './verify.html', './download.html', './subscription-ui.js', './manifest.json', './download-config.js', './vendor/qrcode.min.js', './repair-tracking.html', './icons/icon-192.png', './icons/icon-512.png'];
const FIREBASE_CDN = 'https://www.gstatic.com';
const FIREBASE_MODULES = ['app', 'auth', 'firestore'].map(name => `${FIREBASE_CDN}/firebasejs/12.19.0/firebase-${name}.js`);
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // The local application shell is required. Firebase CDN files are optional:
    // a temporary CDN/network failure must not abort installation of the PWA.
    await cache.addAll(APP_SHELL);
    await Promise.allSettled(FIREBASE_MODULES.map(async url => {
      const response = await fetch(url, { mode: 'cors', cache: 'no-cache' });
      if (response && response.ok) await cache.put(url, response);
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('act-manager-') && key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;
  const firebaseModule = url.origin === FIREBASE_CDN && url.pathname.endsWith('.js');
  if (!sameOrigin && !firebaseModule) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    if (url.pathname.endsWith('/act-control-config.js')) {
      try {
        const fresh = await fetch(request, { cache: 'no-store' });
        if (fresh && fresh.ok) await cache.put(request, fresh.clone());
        return fresh;
      } catch (error) {
        const fallbackConfig = await cache.match(request);
        if (fallbackConfig) return fallbackConfig;
        throw error;
      }
    }
    const isAppFile = request.mode === 'navigate' || /\.(?:js|css|html|json)$/.test(url.pathname) || url.pathname.endsWith('/');
    if (isAppFile && sameOrigin) {
      try {
        const fresh = await fetch(request, { cache: 'no-cache' });
        if (fresh && fresh.ok) { await cache.put(request, fresh.clone()); return fresh; }
      } catch (error) { /* offline: fall back to cache below */ }
    }
    const cached = await cache.match(request, { ignoreSearch: sameOrigin });
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response && response.ok && (response.type === 'basic' || response.type === 'cors')) await cache.put(request, response.clone());
      return response;
    } catch (error) {
      if (sameOrigin) {
        const fallback = await cache.match('./index.html');
        if (fallback) return fallback;
      }
      throw error;
    }
  })());
});
