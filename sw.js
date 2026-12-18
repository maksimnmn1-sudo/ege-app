// Service worker: офлайн-режим. Сначала сеть (чтобы обновления доходили сразу), при её отсутствии — кэш.
const CACHE = 'ege-tinder-v16';
const CORE = [
  './', './index.html', './style.css?v=16', './theme.css?v=14', './legal.html', './legal.js?v=2',
  './app.js?v=37', './data.js?v=6', './storage.js?v=5', './mascot.js', './extras.js', './config.js?v=4',
  './db/data_russian_language.js?v=5', './db/data_social_studies.js?v=5',
  './db/data_math_profile.js?v=4', './db/data_math_basic.js?v=4', './db/data_history.js?v=4',
  './db/data_biology.js?v=4', './db/data_informatics.js?v=4', './db/data_english.js?v=4'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('ege-tinder-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // шрифты и Telegram SDK не трогаем

  e.respondWith(
    fetch(req)
      .then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          e.waitUntil(caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {}));
        }
        return res;
      })
      .catch(async () => {
        const hit = await caches.match(req);
        if (hit) return hit;
        if (req.mode === 'navigate') return await caches.match('./index.html') || Response.error();
        return Response.error();
      })
  );
});
