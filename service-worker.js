
"use strict";

const CACHE_NAME = "shakti-versex-v10";

const APP_FILES = [
  "./",
  "./index.html",
  "./manifest.json",
  "./version.json",
  "./icon-192.png",
  "./icon-512.png"
];

/* Install: download and cache the new app files.
   Do NOT activate automatically. */
self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(APP_FILES))
  );
});

/* Activate only after the user presses UPDATE NOW. */
self.addEventListener("message", event => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key =>
            key.startsWith("shakti-versex-") && key !== CACHE_NAME
          )
          .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

/* App shell is cache-first so a new online version cannot
   silently replace the installed version before approval. */
self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== "GET") return;
  if (url.origin !== self.location.origin) return;

  /* Always check version.json from the network when online. */
  if (url.pathname.endsWith("/version.json")) {
    event.respondWith(
      fetch(request, { cache: "no-store" }).catch(async () => {
        const cached = await caches.match("./version.json");
        return cached || new Response(
          JSON.stringify({ version: "unknown" }),
          { headers: { "Content-Type": "application/json" } }
        );
      })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached;

      return fetch(request).then(response => {
        if (response && response.ok && response.type === "basic") {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      }).catch(async () => {
        if (request.mode === "navigate") {
          return await caches.match("./index.html") ||
                 new Response("You are offline.", {
                   status: 503,
                   headers: { "Content-Type": "text/plain" }
                 });
        }
        throw new Error("Offline and resource not cached");
      });
    })
  );
});
