/* ميزان — Service Worker
   الملفات تُجلب من الشبكة أولاً (حتى تصل التحديثات فوراً)، والنسخة المحفوظة تُستخدم فقط عند انقطاع الإنترنت.
   طلبات Supabase والخطوط الخارجية لا تُخزَّن. */
const CACHE = 'mizan-v39';
const CORE = ['./', './index.html', './cloud.js', './config.js', './mizan-auth.js', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then((r) => r || caches.match('./index.html')))
  );
});
