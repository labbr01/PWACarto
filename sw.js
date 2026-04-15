const CACHE_NAME = "pwa-carto-v8";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./README_DEV.md",
  "./src/app.js",
  "./src/components/app-shell.js",
  "./src/components/map-view.js",
  "./src/components/data-panel.js",
  "./src/services/arcgis-service.js",
  "./src/services/local-cache.js",
  "./vendor/duckdb/duckdb-browser-mvp.worker.js",
  "./vendor/duckdb/duckdb-mvp.wasm",
  "./vendor/duckdb/duckdb-browser-eh.worker.js",
  "./vendor/duckdb/duckdb-eh.wasm"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) {
        return cached;
      }

      return fetch(event.request)
        .then((response) => {
          const cloned = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, cloned));
          return response;
        })
        .catch(() => caches.match("./index.html"));
    })
  );
});
