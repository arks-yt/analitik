// Офлайн-кеш оболонки програми + відкриття програми по натисканню на сповіщення
const CACHE = 'zlit-v2';
const FILES = ['./', 'index.html', 'style.css', 'config.js', 'i18n.js', 'countries.js', 'insights.js', 'demo.js', 'api.js', 'app.js', 'manifest.webmanifest', 'icons/icon-192.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // спершу мережа (щоб оновлення приходили одразу), без мережі — кеш
  e.respondWith(fetch(e.request).then((r) => { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request)));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((cl) => { if (cl.length) return cl[0].focus(); return self.clients.openWindow('./index.html#alerts'); }));
});
