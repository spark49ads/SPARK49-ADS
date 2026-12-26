const CACHE_NAME = 'orbis-bridge-v2';

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const base = self.registration.scope;
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll([
      new URL('./', base).href,
      new URL('./index.html', base).href,
      new URL('./manifest.json', base).href,
      new URL('./icon-192.png', base).href,
      new URL('./icon-512.png', base).href
    ]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith('orbis-bridge-') && name !== CACHE_NAME)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  const scopeUrl = new URL(self.registration.scope);

  if (request.method !== 'GET' || url.origin !== scopeUrl.origin ||
      !url.pathname.startsWith(scopeUrl.pathname)) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          const cache = await caches.open(CACHE_NAME);
          cache.put(new URL('./index.html', scopeUrl).href, response.clone());
        }
        return response;
      } catch (error) {
        return (await caches.match(new URL('./index.html', scopeUrl).href)) ||
               (await caches.match(new URL('./', scopeUrl).href));
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response && response.ok) {
        const cache = await caches.open(CACHE_NAME);
        cache.put(request, response.clone());
      }
      return response;
    } catch (error) {
      return new Response('Offline', { status: 503, statusText: 'Offline' });
    }
  })());
});
