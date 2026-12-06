
const CACHE_NAME = "shakti-versex-v5";
const CACHE_PREFIX = "shakti-versex-";

// Kashmir snow mountain background
const KASHMIR_BG_URL =
  "https://images.unsplash.com/photo-1454496522488-7a8e488e8606?auto=format&fit=crop&w=1800&q=85";

// App files
const APP_SHELL = [
  new URL("./", self.registration.scope).toString(),
  new URL("index.html", self.registration.scope).toString(),
  new URL("manifest.json", self.registration.scope).toString(),
  new URL("icon-192.png", self.registration.scope).toString(),
  new URL("icon-512.png", self.registration.scope).toString()
];

// INSTALL: Cache app files and Kashmir background
self.addEventListener("install", event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      await cache.addAll(APP_SHELL);

      // Save the background image for offline use.
      try {
        const imageResponse = await fetch(KASHMIR_BG_URL, {
          mode: "no-cors",
          cache: "no-store"
        });

        if (
          imageResponse &&
          (imageResponse.ok || imageResponse.type === "opaque")
        ) {
          await cache.put(KASHMIR_BG_URL, imageResponse);
        }
      } catch (error) {
        console.log("Background image caching failed:", error);
      }

      // Do not activate until user presses UPDATE NOW.
    })()
  );
});

// Activate only after user presses UPDATE NOW.
self.addEventListener("message", event => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

// ACTIVATE: Remove old app caches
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

// FETCH: Offline and online support
self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== "GET") return;

  // Kashmir background: cache-first for offline display.
  if (request.url === KASHMIR_BG_URL) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const savedImage = await cache.match(KASHMIR_BG_URL);

        if (savedImage) return savedImage;

        try {
          const response = await fetch(request);

          if (
            response &&
            (response.ok || response.type === "opaque")
          ) {
            await cache.put(KASHMIR_BG_URL, response.clone());
          }

          return response;
        } catch (error) {
          return new Response("", {
            status: 503,
            statusText: "Background image unavailable offline"
          });
        }
      })()
    );

    return;
  }

  // Ignore other external requests.
  if (url.origin !== self.location.origin) return;

  if (!url.href.startsWith(self.registration.scope)) return;

  // Always check version.json directly from network.
  if (url.pathname.endsWith("/version.json")) return;

  // App files: network first, cache fallback.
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
