const CACHE = __CACHE__,
  ASSETS = __ASSETS__;
self.addEventListener("install", (event) =>
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS))),
);
self.addEventListener("message", (event) => {
  if (event.data?.type === "ACTIVATE") self.skipWaiting();
});
self.addEventListener("activate", (event) =>
  event.waitUntil(
    caches.keys().then(async (keys) => {
      const releases = keys.filter((k) => k.startsWith("eva-chrono-release-"));
      for (const key of releases.slice(0, -3))
        if (key !== CACHE) await caches.delete(key);
      await self.clients.claim();
    }),
  ),
);
self.addEventListener("fetch", (event) => {
  if (
    event.request.method !== "GET" ||
    new URL(event.request.url).origin !== self.location.origin
  )
    return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      if (
        event.request.mode === "navigate" &&
        [
          self.registration.scope,
          new URL("./index.html", self.registration.scope).href,
        ].includes(event.request.url.split("?")[0])
      ) {
        const cached = await cache.match(
          new URL("./index.html", self.registration.scope),
        );
        if (cached) return cached;
      }
      const cached = await cache.match(event.request);
      if (cached) return cached;
      // Snapshot URLs are immutable. Old pages may still ask for their old snapshot.
      const older = await caches.match(event.request);
      if (older) return older;
      return fetch(event.request);
    })(),
  );
});
