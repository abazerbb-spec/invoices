/* ميزان — Service Worker
   الملفات تُجلب من الشبكة أولاً، والنسخة المحفوظة تُستخدم فقط عند انقطاع الإنترنت.
   GitHub Pages يسمح للمتصفح بإعادة استخدام الملف 10 دقائق، فنطلب no-cache حتى يسأل عن الجديد كل مرة ولا تختلط ملفات نسختين.
   غيّر رقم CACHE مع كل تحديث: منه تعرف الصفحات المفتوحة أن هناك نسخة جديدة.
   طلبات Supabase والخطوط الخارجية لا تُخزَّن. */
const CACHE = 'mizan-v53';
const CORE = ['./', './index.html', './countries.js', './offers.js', './guide.js', './ledger.js', './qr.js', './stamp.js', './claims.js', './daily.js', './mail.js', './sync.js', './team.js', './menus.js', './cloud.js', './config.js', './i18n.js', './mizan-auth.js', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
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
    fetch(req.mode === 'navigate' ? new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : new Request(req, { cache: 'no-cache' })).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('./index.html')))
  );
});
// الضغط على تنبيه "عميل جديد" يفتح البرنامج
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((w) => (w.length ? w[0].focus() : self.clients.openWindow('./'))));
});
