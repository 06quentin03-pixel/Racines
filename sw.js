// Racines hors ligne : l'appli s'ouvre depuis l'appareil et se met à jour quand il y a Internet.
const CACHE = 'racines-v3';
const FICHIERS = ['./', 'index.html', 'manifest.json', 'icone.png', 'vendor/pdf.js', 'vendor/pdf.worker.js'];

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
  const url = new URL(r.url); url.search = url.hash = '';
  const accueil = new URL('index.html', self.registration.scope).href;
  // Seule la page d'accueil est rangée sous index.html : ouvrir icone.png ne doit pas la remplacer.
  const cle = url.href === self.registration.scope ? accueil : url.href;
  const connu = FICHIERS.some((f) => new URL(f, self.registration.scope).href === cle);
  if (!connu) { if (r.mode === 'navigate') e.respondWith(fetch(r).catch(() => caches.match(accueil, { cacheName: CACHE }).then((p) => p || Response.error()))); return; }
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const garde = await c.match(cle);
    const neuf = fetch(url.href, { cache: 'no-cache' }).then(async (rep) => { if (rep.ok) await c.put(cle, rep.clone()); return rep; });
    if (!garde) return neuf;
    e.waitUntil(neuf.catch(() => {}));
    return garde;
  }));
});
