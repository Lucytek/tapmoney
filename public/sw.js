// Rete prima, cache solo se si è offline: così gli aggiornamenti arrivano subito.
const C = 'tapmoney-v34';
const SHELL = ['./', 'index.html', 'p.html', 'style.css', 'common.js', 'app.js', 'pay.js', 'qrcode.js', 'manifest.webmanifest', 'icon-180.png', 'satispay.png', 'icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('tapmoney-') && x !== C).map(x => caches.delete(x)))));
  self.clients.claim();
});
// Notifiche: "Luca dice di averti pagato 12,00 €"
self.addEventListener('push', e => {
  let m = {}; try { m = e.data.json(); } catch (x) {}
  e.waitUntil(self.registration.showNotification(m.title || 'TAP MONEY', {
    body: m.body || '', tag: m.tag, icon: 'icon-180.png', badge: 'icon-180.png', data: {url: m.url || './'}
  }));
});
// Toccando la notifica si apre la richiesta nell'app (o si porta in primo piano quella già aperta).
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  const c = new URL(url).searchParams.get('c');
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(list => {
    const w = list.find(x => x.url.startsWith(self.registration.scope) && !x.url.includes('p.html'));
    if (w) { if (c) w.postMessage({c}); return w.focus(); }
    return self.clients.openWindow(url);
  }));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/')) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); }
    return r;
  }).catch(() => caches.match(e.request, {ignoreSearch: true})));
});
