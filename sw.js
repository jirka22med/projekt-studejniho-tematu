/* Service worker – offline režim pro studijní materiál Zedník.
   Při změně souborů zvyš číslo verze (CACHE), ať se stará cache nahradí. */
const CACHE = 'zednik-v1';
const CORE = [
  './',
  './zednik-zaverecne-zkousky.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE)
      .then(function (c) {
        return Promise.all(CORE.map(function (u) { return c.add(u).catch(function () {}); }));
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.filter(function (k) { return k !== CACHE && k.indexOf('zednik-') === 0; })
          .map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

/* Cache first + tiché obnovení na pozadí (stale-while-revalidate) */
self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET') return;
  var u = new URL(r.url);
  if (u.origin !== self.location.origin) return;

  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(r, { ignoreSearch: true }).then(function (hit) {
      var net = fetch(r).then(function (res) {
        if (res && res.ok) { c.put(r, res.clone()); }
        return res;
      }).catch(function () { return null; });

      if (hit) { e.waitUntil(net); return hit; }

      return net.then(function (res) {
        if (res) return res;
        if (r.mode === 'navigate') {
          return c.match('./zednik-zaverecne-zkousky.html').then(function (f) {
            return f || c.match('./');
          }).then(function (f) {
            return f || new Response('Offline', { status: 503, statusText: 'Offline' });
          });
        }
        return new Response('Offline', { status: 503, statusText: 'Offline' });
      });
    });
  }));
});
