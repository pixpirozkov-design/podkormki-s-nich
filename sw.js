// Service worker: весь гайд доступен офлайн, но страница (HTML) при каждом
// открытии сверяется с сервером в обход кэша — иначе GitHub Pages (max-age=600)
// и старый кэш SW показывали пользователям устаревшие копии до 10+ минут.
var CACHE = 'nich-podkormki-v8';
var CORE = [
  '.',
  'index.html',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
  'icons/maskable-512.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(CORE.map(function (url) {
        return fetch(new Request(url, { cache: 'no-cache' })).then(function (resp) {
          if (resp && resp.status === 200) return cache.put(url, resp);
        }).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k !== CACHE) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var isPage = e.request.mode === 'navigate' || e.request.destination === 'document';
  if (isPage) {
    // Сеть прежде всего + обход HTTP-кэша: HTML всегда свежий.
    // Кэш — только если сети нет (офлайн-режим сохраняется).
    e.respondWith(
      fetch(e.request, { cache: 'no-cache' }).then(function (resp) {
        if (resp && resp.status === 200 && resp.type === 'basic') {
          var copy = resp.clone();
          caches.open(CACHE).then(function (cache) { cache.put(e.request, copy); });
        }
        return resp;
      }).catch(function () {
        return caches.match(e.request, { ignoreSearch: true }).then(function (c) {
          return c || caches.match('index.html');
        });
      })
    );
    return;
  }
  // Картинки и манифест — из кэша прежде всего
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(function (cached) {
      if (cached) return cached;
      return fetch(e.request).then(function (resp) {
        if (resp && resp.status === 200 && resp.type === 'basic') {
          var copy = resp.clone();
          caches.open(CACHE).then(function (cache) { cache.put(e.request, copy); });
        }
        return resp;
      }).catch(function () {
        return caches.match('index.html');
      });
    })
  );
});
