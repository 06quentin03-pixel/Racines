// Racines hors ligne : l'appli s'ouvre depuis l'appareil et se met à jour quand il y a Internet.
const CACHE = 'racines-v1';
const FICHIERS = ['./', 'index.html', 'manifest.json', 'icone.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FICHIERS.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  // On ne touche qu'aux caches de Racines : d'autres applis partagent la même adresse GitHub.
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('racines-') && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || !r.url.startsWith(self.registration.scope)) return;
  const cle = r.mode === 'navigate' ? 'index.html' : r;
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const garde = await c.match(cle, { ignoreSearch: true });
    const neuf = fetch(r.url, { cache: 'no-cache' }).then(async (rep) => { if (rep.ok) await c.put(cle, rep.clone()); return rep; });
    if (!garde) return neuf;
    e.waitUntil(neuf.catch(() => {}));
    return garde;
  }));
});
