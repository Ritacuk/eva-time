const CACHE = "eva-chrono-release-dev-0.0.2-84ab914d12b1",
  ASSETS = ["./","./index.html","./manifest.webmanifest","./LICENSE","./app/care.js","./app/chrono.css","./app/core/backup.js","./app/core/db.js","./app/core/fonts.js","./app/core/format.js","./app/core/media.js","./app/core/power.js","./app/core/scenes.js","./app/core/time-engine.js","./app/core/updater.js","./app/eva.css","./app/eva.js","./app/eva/adapter.js","./app/main.js","./app/platform/pwa.js","./app/platform/runtime.js","./app/storage.js","./app/version.js","./public/icon-192.png","./public/icon-512.png","./public/icon.svg","./vendor/moveable.min.js","./vendor/provenance.json"];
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
