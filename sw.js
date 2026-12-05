const CACHE_NAME = 'word-realm-v13';
const APP_FILES = [
  './', './index.html', './manifest.webmanifest',
  './assets/favicon.svg', './assets/share-card.svg',
  './assets/css/base.css', './assets/css/views.css', './assets/css/battle.css',
  './assets/js/words.js', './assets/data/ielts-words.js', './assets/data/ielts-detail.js', './assets/data/cet4-detail/index.js', './assets/js/content.js', './assets/js/audio.js',
  './assets/js/sprites.js', './assets/js/core.js', './assets/js/views.js',
  './assets/js/battle.js', './assets/js/writing.js', './assets/js/translation.js',
  './assets/js/app.js'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
  )));
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => {
    if (response.ok) caches.open(CACHE_NAME).then(cache => cache.put(request, response.clone()));
    return response;
  })));
});
