/* CheQ Printer offline support for the installed apps.
   Only app files are cached. Cheque data is never sent anywhere: it stays in the browser's own storage. */
var CACHE = 'cheqprinter-app-v1';
var FILES = [
  'cheqprinter-lite.html',
  'cheqprinter-plus.html',
  'cheqprinter-lite.webmanifest',
  'cheqprinter-plus.webmanifest',
  '../assets/app-icons/app-lite-192.png',
  '../assets/app-icons/app-lite-512.png',
  '../assets/app-icons/app-plus-192.png',
  '../assets/app-icons/app-plus-512.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('cheqprinter-app-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

/* Network first, so an update reaches users the next time they open the app online.
   Offline, or if the network is slow (over 4 seconds), the saved copy is used. */
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  var key = new URL(req.url); key.search = ''; key = key.href;
  e.respondWith(new Promise(function (resolve) {
    var done = false;
    function fromCache() {
      return caches.open(CACHE).then(function (c) { return c.match(key); });
    }
    var timer = setTimeout(function () {
      fromCache().then(function (r) { if (r && !done) { done = true; resolve(r); } });
    }, 4000);
    fetch(req).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(key, copy); });
      }
      clearTimeout(timer);
      if (!done) { done = true; resolve(res); }
    }).catch(function () {
      clearTimeout(timer);
      fromCache().then(function (r) {
        if (!done) { done = true; resolve(r || new Response('Offline and not saved yet. Connect once to save the app for offline use.', { status: 503, headers: { 'Content-Type': 'text/plain' } })); }
      });
    });
  }));
});
