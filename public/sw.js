/* mise service worker: keeps the app shell, last kitchen state and Simple Recipes for offline reading. */
const VERSION = 'mise-shell-v18';
const SHELL_CACHE = `${VERSION}-shell`;
const ASSET_CACHE = `${VERSION}-assets`;
const API_CACHE = `${VERSION}-api`;
const SIMPLE_RECIPES_API = '/api/published/cookbooks/simple-recipes';
const SHELL_FILES = [
  '/',
  '/index.html',
  '/favicon.svg',
  '/manifest.webmanifest',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_FILES.map((url) => new Request(url, { cache: 'reload' }))))
      .catch(() => {})
      .then(() => preCacheSimpleRecipes())
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => !key.startsWith(VERSION)).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

// Saves the built-in Simple Recipes list so its recipes open without a network connection.
// A logged-out install cannot read the list. That must not stop the install.
async function preCacheSimpleRecipes() {
  try {
    const response = await fetch(SIMPLE_RECIPES_API, { credentials: 'same-origin' });
    if (response && response.ok) {
      const cache = await caches.open(API_CACHE);
      await cache.put(SIMPLE_RECIPES_API, response.clone());
    }
  } catch {
    // Try again on the first online visit from the cookbook page.
  }
}

async function networkFirst(request, cacheName, fallbackUrl) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (response && response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    if (fallbackUrl) {
      const shell = await caches.open(SHELL_CACHE);
      const fallback = (await shell.match(fallbackUrl)) || (await shell.match('/'));
      if (fallback) return fallback;
    }
    throw new Error('offline');
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(ASSET_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response && (response.ok || response.type === 'opaque')) cache.put(request, response.clone());
  return response;
}

function offlineJsonError(message) {
  return new Response(JSON.stringify({ error: message }), {
    status: 503,
    headers: { 'Content-Type': 'application/json' }
  });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (url.origin === self.location.origin && url.pathname === '/api/state') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(API_CACHE);
        try {
          const response = await fetch(request);
          if (response && response.ok) cache.put(request, response.clone());
          return response;
        } catch {
          const cached = await cache.match(request);
          if (cached) {
            const headers = new Headers(cached.headers);
            headers.set('X-Mise-Offline', '1');
            return new Response(cached.body, { status: cached.status, statusText: cached.statusText, headers });
          }
          return offlineJsonError('You are offline and no saved copy is available yet.');
        }
      })()
    );
    return;
  }

  // Simple Recipes: keep the last good list and serve it when the network is down.
  if (url.origin === self.location.origin && url.pathname === SIMPLE_RECIPES_API && !url.search) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(API_CACHE);
        try {
          const response = await fetch(request);
          if (response && response.ok) await cache.put(SIMPLE_RECIPES_API, response.clone());
          return response;
        } catch {
          const cached = await cache.match(SIMPLE_RECIPES_API);
          if (cached) {
            const headers = new Headers(cached.headers);
            headers.set('X-Mise-Offline', '1');
            return new Response(cached.body, { status: cached.status, statusText: cached.statusText, headers });
          }
          return offlineJsonError('You are offline and Simple Recipes has not been saved on this device yet.');
        }
      })()
    );
    return;
  }

  if (url.origin === self.location.origin && url.pathname.startsWith('/api/')) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request, SHELL_CACHE, '/index.html').catch(() => caches.match('/index.html')));
    return;
  }

  if (url.origin === self.location.origin) {
    event.respondWith(cacheFirst(request).catch(() => Response.error()));
    return;
  }

  // Fonts and other cross-origin files: try the network, fall back to a saved copy.
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && (response.ok || response.type === 'opaque')) {
          caches.open(ASSET_CACHE).then((cache) => cache.put(request, response.clone())).catch(() => {});
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.open(ASSET_CACHE).then((cache) => cache.match(request));
        return cached || Response.error();
      })
  );
});
