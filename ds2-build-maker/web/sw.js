// Offline support: precache the app shell, core and data; cache item icons as they are seen.
// Bump VERSION whenever any precached file changes.
const VERSION = 'v27-2026-12-08';
const SHELL = `shell-${VERSION}`, RUNTIME = 'runtime-v1';
const PRECACHE = [
  './', 'index.html', 'manifest.webmanifest', 'icon.svg', 'icon-maskable.svg', 'css/app.css',
  'js/app.js', 'js/dom.js', 'js/store.js', 'js/catalog.js', 'js/picker.js', 'js/frames.js', 'js/util.js', 'js/opt-worker.js', 'js/consumables.js',
  'js/views/build.js', 'js/views/gear.js', 'js/views/optimize.js', 'js/views/damage.js', 'js/views/saves.js',
  '../port/core/data.js', '../port/core/character.js', '../port/core/optimizer.js', '../port/core/format.js', '../port/core/damage.js',
  '../data/ds2_data.json', '../data/ds2_consumables.json', '../data/ds2_damage.json', '../data/ds2_frames.json',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('shell-') && k !== SHELL).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const url = new URL(req.url);
  // icons: cache on first use
  if (url.pathname.includes('/Assets/')) {
    e.respondWith(caches.open(RUNTIME).then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req).catch(() => null);
      if (res && res.ok) c.put(req, res.clone());
      return res || new Response('', { status: 404 });
    }));
    return;
  }
  // shell: cache first, then network (navigations fall back to index.html)
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).catch(() =>
    req.mode === 'navigate' ? caches.match('index.html') : new Response('', { status: 504 }))));
});
