const CACHE = 'lumora-shell-v1';
const SHELL = ['./','./index.html','./styles.css','./app.js','./auth.js','./auth-config.js','./manifest.webmanifest','./favicon.svg','./logo.svg'];
self.addEventListener('install', event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL))));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith('lumora-shell-') && key !== CACHE) await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const request = event.request, url = new URL(request.url), scope = new URL(self.registration.scope);
  if (request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async () => (await caches.match(new URL('index.html', scope).href)) || Response.error()));
    return;
  }
  if (!SHELL.some(path => new URL(path, scope).pathname === url.pathname)) return;
  event.respondWith((async () => (await caches.match(request, {ignoreSearch:true})) || fetch(request))());
});
