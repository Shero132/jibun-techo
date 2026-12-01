/* =========================================================
   オフラインでも開けるようにするための仕組み（Service Worker）
   ネットにつながっているときは最新版を取りに行き、
   つながっていないときは保存しておいたものを使う。
   ========================================================= */
const CACHE = 'jibun-techo-v2';
const FILES = [
  './', 'index.html', 'style.css', 'manifest.webmanifest',
  'js/core.js', 'js/store.js', 'js/todo.js', 'js/today.js', 'js/calendar.js', 'js/repeat.js',
  'js/money.js', 'js/memo.js', 'js/settings.js', 'js/main.js',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req)
      .then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
        return res;
      })
      .catch(() => caches.match(req).then(r => r || caches.match('index.html')))
  );
});
