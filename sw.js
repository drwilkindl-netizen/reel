// Service Worker for reel — enables offline loading & installable PWA experience on mobile.

const CACHE_NAME = 'reel-pwa-v1';
const APP_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './assets/wreel-mark.svg',
  './assets/favicon-64.png',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './js/app.js',
  './js/palettes.js',
  './js/generator.js',
  './js/renderer.js',
  './js/audio.js',
  './js/exporter.js',
  './js/storage.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Only cache same-origin static assets; let Gemini API / Google Fonts pass through
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) {
        // Refresh in background for next launch
        fetch(request)
          .then((res) => {
            if (res && res.status === 200 && res.type === 'basic') {
              caches.open(CACHE_NAME).then((cache) => cache.put(request, res.clone()));
            }
          })
          .catch(() => {});
        return cached;
      }
      return fetch(request).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return res;
      });
    })
  );
});
