'use strict';
/* ルーンアリーナ Service Worker
 * アプリシェルと静的アセットだけキャッシュ。/api/ は常にネットワーク。
 * 更新時は CACHE_VERSION を上げること。
 */
const CACHE_VERSION = 'rune-arena-v30';
const SHELL = [
  '/',
  '/index.html',
  '/style.css?v=30',
  '/app.js?v=30',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(SHELL))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter(k => k !== CACHE_VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET') return;
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname === '/healthz') return; // ネットワークのみ

  if (event.request.mode === 'navigate' || /\.(?:css|js)$/.test(url.pathname)) {
    // ページ遷移はネットワーク優先、オフライン時はキャッシュ済みシェル
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(event.request.mode === 'navigate' ? '/index.html' : event.request, copy));
          return res;
        })
        .catch(() => caches.match(event.request.mode === 'navigate' ? '/index.html' : event.request))
    );
    return;
  }

  // 静的アセットはキャッシュ優先＋裏で更新
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const network = fetch(event.request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(event.request, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
