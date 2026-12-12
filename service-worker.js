const CACHE_NAME = 'classwiz-fx991ex-v1';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './styles/main.css',
  './assets/icon-192.svg',
  './assets/icon-512.svg',
  './src/app.js',
  './src/engine/exact.js',
  './src/engine/complex.js',
  './src/engine/parser.js',
  './src/engine/matrix.js',
  './src/engine/solver.js',
  './src/engine/calculus.js',
  './src/engine/basen.js',
  './src/ui/keypad.js',
  './src/ui/modes.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (!response || response.status !== 200 || response.type !== 'basic') {
          return response;
        }
        const clone = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        return response;
      });
    })
  );
});
