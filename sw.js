const CACHE = 'kundli-d594aa801347';
const FILES = ["app.webmanifest","cities.tsv","icon-192.png","icon-512.png","icon-amber.png","icon-cream.png","icon-knight.png","icon-midnight.png","icon-white.png","index.html","assets/index-DRM_Ch0k.css","assets/index-M8p1iyCc.js","assets/orrery-worker-DEal6jjF.js","assets/swisseph-1SQXIQVU.data","assets/swisseph-BqKK9TOX.wasm"];

addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))));
addEventListener('message', (e) => { if (e.data === 'take over') skipWaiting(); });
addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith('kundli-') && name !== CACHE) await caches.delete(name);
  await clients.claim();
})()));
addEventListener('fetch', (e) => {
  // Requests to Google are never touched or stored.
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const wanted = e.request.mode === 'navigate' && new URL(e.request.url).pathname === new URL(registration.scope).pathname ? 'index.html' : e.request;
  e.respondWith(caches.open(CACHE).then(async (cache) => (await cache.match(wanted)) ?? fetch(e.request)));
});
