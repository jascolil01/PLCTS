/* Offline support: network-first (always fresh when online), cached copy when offline */
const CACHE = 'plcts-v5';
const ASSETS = ['./', 'index.html', 'manifest.json', 'css/style.css', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  ...['ui', 'svg', 'solver', 'components', 'components2', 'components3', 'components4', 'components5', 'components6', 'components7', 'audio', 'sim', 'machines', 'machines2', 'scenarios', 'scenarios2',
    'schematics', 'schematics2', 'schematics3', 'plcview', 'paths', 'paths2', 'app', 'app2', 'app3', 'library', 'library2', 'home', 'modes', 'learn', 'components8', 'components9', 'components10', 'components11', 'components12', 'components13', 'components14', 'machines3', 'schematics4', 'scenarios3', 'track', 'wirelab', 'components15', 'components16', 'components17', 'rootcause', 'washdown', 'machines4', 'machines5', 'machines6', 'schematics5', 'scenarios4', 'scenarios5', 'scenarios6', 'scenarios7', 'scenarios8'].map(f => `js/${f}.js`)];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(ASSETS.map(a => c.add(a).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
