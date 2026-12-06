const CACHE_NAME = "shakti-versex-v6";
const CACHE_PREFIX = "shakti-versex-";
const FOREST_BG_URL = "https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1800&q=85";

const APP_SHELL = [
  new URL("./", self.registration.scope).toString(),
  new URL("index.html", self.registration.scope).toString(),
  new URL("manifest.json", self.registration.scope).toString(),
  new URL("icon-192.png", self.registration.scope).toString(),
  new URL("icon-512.png", self.registration.scope).toString()
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // App shell must cache successfully or the new worker install fails safely.
    await cache.addAll(APP_SHELL);
    // Cross-origin Unsplash image is stored as an opaque response when permitted.
    try {
      const image = await fetch(FOREST_BG_URL, { mode: "no-cors", cache: "reload" });
      if (image && (image.ok || image.type === "opaque")) {
        await cache.put(FOREST_BG_URL, image.clone());
      }
    } catch (error) {
      // The app remains installable; background will retry on first online visit.
      console.warn("Forest image cache skipped:", error);
    }
    // Deliberately do not call skipWaiting here.
  })());
});

self.addEventListener("message", event => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  // Never cache the release manifest; it must always be fresh.
  if (url.origin === self.location.origin && url.pathname.endsWith("/version.json")) return;

  // Forest image: cache first, then network; opaque responses are cacheable.
  if (request.url === FOREST_BG_URL) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const saved = await cache.match(FOREST_BG_URL);
      if (saved) return saved;
      try {
        const response = await fetch(request);
        if (response && (response.ok || response.type === "opaque")) {
          await cache.put(FOREST_BG_URL, response.clone());
        }
        return response;
      } catch (error) {
        return new Response("", { status: 503, statusText: "Forest background unavailable offline" });
      }
    })());
    return;
  }

  if (url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      const response = await fetch(request);
      if (response && response.ok) await cache.put(request, response.clone());
      return response;
    } catch (error) {
      const cached = await cache.match(request) || await caches.match(request);
      if (cached) return cached;
      if (request.mode === "navigate") {
        return await cache.match(new URL("./", self.registration.scope).toString()) ||
               await cache.match(new URL("index.html", self.registration.scope).toString());
      }
      throw error;
    }
  })());
});
