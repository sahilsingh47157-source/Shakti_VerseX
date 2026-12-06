
const CACHE_NAME = "shakti-versex-v8";
const CACHE_PREFIX = "shakti-versex-";

const FILES = [
 "./",
 "./index.html",
 "./manifest.json",
 "./version.json",
 "./icon-192.png",
 "./icon-512.png"
];

self.addEventListener("install", event => {
 event.waitUntil((async () => {
  const cache = await caches.open(CACHE_NAME);
  await Promise.all(FILES.map(async file => {
   try {
    const response = await fetch(file, {cache:"reload"});
    if(response.ok) await cache.put(file, response);
   } catch(e) {}
  }));
 })());
});

self.addEventListener("activate", event => {
 event.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys
   .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
   .map(key => caches.delete(key))
  );
  await self.clients.claim();
 })());
});

self.addEventListener("message", event => {
 if(event.data && event.data.type === "SKIP_WAITING"){
  self.skipWaiting();
 }
});

self.addEventListener("fetch", event => {
 const request = event.request;
 if(request.method !== "GET") return;

 const url = new URL(request.url);
 if(url.origin !== self.location.origin) return;

 if(url.pathname.endsWith("/version.json")){
  event.respondWith(
   fetch(request, {cache:"no-store"})
    .catch(() => caches.match("./version.json"))
  );
  return;
 }

 if(request.mode === "navigate"){
  event.respondWith((async () => {
   try {
    const fresh = await fetch(request);
    const cache = await caches.open(CACHE_NAME);
    cache.put("./index.html", fresh.clone()).catch(()=>{});
    return fresh;
   } catch(e) {
    return await caches.match(request)
     || await caches.match("./index.html")
     || await caches.match("./");
   }
  })());
  return;
 }

 event.respondWith((async () => {
  const cached = await caches.match(request);
  if(cached) return cached;

  try {
   const fresh = await fetch(request);
   if(fresh.ok){
    const cache = await caches.open(CACHE_NAME);
    cache.put(request, fresh.clone()).catch(()=>{});
   }
   return fresh;
  } catch(e) {
   return cached || Response.error();
  }
 })());
});
