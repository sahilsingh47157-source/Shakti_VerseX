
const CACHE_NAME = "shakti-versex-v2";
const CACHE_PREFIX = "shakti-versex-";

const APP_SHELL = [
  new URL("./", self.registration.scope).toString(),
  new URL("index.html", self.registration.scope).toString(),
  new URL("manifest.json", self.registration.scope).toString(),
  new URL("icon-192.png", self.registration.scope).toString(),
  new URL("icon-512.png", self.registration.scope).toString()
];

// INSTALL: Cache important app files
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await cache.addAll(APP_SHELL);
      await self.skipWaiting();
    })()
  );
});

// ACTIVATE: Clean only old Shakti VerseX caches
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();

      await Promise.all(
        keys
          .filter(
            (key) =>
              key.startsWith(CACHE_PREFIX) &&
              key !== CACHE_NAME
          )
          .map((key) => caches.delete(key))
      );

      await self.clients.claim();
    })()
  );
});

// FETCH: Offline and online support
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== "GET") return;

  if (url.origin !== self.location.origin) return;

  if (!url.href.startsWith(self.registration.scope)) return;

  // Navigation: Network first, cache fallback
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);

          if (response.ok) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(request, response.clone());
          }

          return response;
        } catch (error) {
          return (
            await caches.match(request)
          ) || (
            await caches.match(
              new URL("./", self.registration.scope).toString()
            )
          );
        }
      })()
    );

    return;
  }

  // Other files: Cache first, network fallback
  event.respondWith(
    (async () => {
      const cached = await caches.match(request);

      if (cached) return cached;

      const response = await fetch(request);

      if (response.ok) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }

      return response;
    })()
  );
});
