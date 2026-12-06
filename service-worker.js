
const CACHE_NAME = "shakti-versex-v4";
const CACHE_PREFIX = "shakti-versex-";

const APP_SHELL = [
  new URL("./", self.registration.scope).toString(),
  new URL("index.html", self.registration.scope).toString(),
  new URL("manifest.json", self.registration.scope).toString(),
  new URL("icon-192.png", self.registration.scope).toString(),
  new URL("icon-512.png", self.registration.scope).toString()
];

// Install new version, but DO NOT activate automatically.
self.addEventListener("install", event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await cache.addAll(APP_SHELL);
    })()
  );
});

// Activate only after user presses UPDATE NOW.
self.addEventListener("message", event => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("activate", event => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();

      await Promise.all(
        keys
          .filter(key =>
            key.startsWith(CACHE_PREFIX) &&
            key !== CACHE_NAME
          )
          .map(key => caches.delete(key))
      );

      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== "GET") return;
  if (url.origin !== self.location.origin) return;
  if (!url.href.startsWith(self.registration.scope)) return;

  // Always check version.json directly from network.
  if (url.pathname.endsWith("/version.json")) return;

  event.respondWith(
    (async () => {
      try {
        const response = await fetch(request);

        if (response && response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }

        return response;
      } catch (error) {
        const cached = await caches.match(request);

        if (cached) return cached;

        if (request.mode === "navigate") {
          return await caches.match(
            new URL("./", self.registration.scope).toString()
          );
        }

        throw error;
      }
    })()
  );
});
