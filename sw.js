/* VR CRED — service worker da tela offline.
   Regra de ouro: NUNCA cachear API, Pix ou relatório.
   Só guarda a página offline e ícones estáticos seguros.
   A página principal é sempre buscada na rede (preço/fluxo sempre atuais);
   sem internet, cai na tela offline da VR. */
'use strict';

var CACHE = 'vrcred-offline-v1';
var OFFLINE_URL = '/offline.html';
var PRECACHE = [
  OFFLINE_URL,
  '/favicon-32.png',
  '/apple-touch-icon.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) { return cache.addAll(PRECACHE); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return key === CACHE ? null : caches.delete(key);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var request = event.request;

  /* Só GET da própria origem. POST (Pix etc.) e chamadas ao servidor
     (outra origem) passam direto, sem tocar em cache. */
  if (request.method !== 'GET') return;

  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  /* API nunca entra em cache. */
  if (url.pathname.indexOf('/api/') === 0) return;

  /* Navegação: rede primeiro; sem internet, tela offline da VR. */
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(function () {
        return caches.match(OFFLINE_URL);
      })
    );
    return;
  }

  /* Ícones pré-cacheados: cache primeiro (são estáticos e seguros). */
  if (PRECACHE.indexOf(url.pathname) !== -1) {
    event.respondWith(
      caches.match(request).then(function (cached) {
        return cached || fetch(request);
      })
    );
  }
  /* Todo o resto: comportamento normal do navegador, sem cache nosso. */
});
