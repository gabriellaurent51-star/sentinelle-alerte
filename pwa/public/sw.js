// Service worker de Sentinelle Alerte : démarrage hors connexion et notifications.
const CACHE = 'sentinelle-v15';
const BASE = ['./', 'index.html', 'manifest.webmanifest', 'icone-192.png', 'icone-180.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(BASE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim()));
});
// Page : réseau d'abord (toujours la dernière version), copie locale si pas de connexion.
// Fichiers du site : copie locale d'abord. Données (Supabase) : jamais mises en cache ici.
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const racine = new URL(self.registration.scope).pathname;
  const app = u.pathname === racine || u.pathname === racine + 'index.html';
  // Une autre page du site (aperçu…) n'est jamais gardée à la place de l'application
  if (e.request.mode === 'navigate' && !app) return;
  if (app) {
    e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put('index.html', c)); return r; })
      .catch(() => caches.match('index.html')));
    return;
  }
  e.respondWith(caches.match(e.request).then((m) => m || fetch(e.request)));
});

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { titre: 'Sentinelle Alerte', corps: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.titre || 'Sentinelle Alerte', {
    body: d.corps || '', tag: d.tag || undefined, icon: 'icone-192.png', badge: 'icone-192.png', lang: 'fr', data: { focus: d.focus || '' },
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const focus = (e.notification.data && e.notification.data.focus) || '';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((liste) => {
    for (const c of liste) { c.postMessage({ focus }); return c.focus(); }
    return self.clients.openWindow('./' + (focus ? '#focus=' + focus : ''));
  }));
});
