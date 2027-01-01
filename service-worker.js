/* رفيق المذاكرة — Service Worker
   Caches ONLY the app shell (same-origin files). Never caches user data,
   activation codes, or cross-origin requests (YouTube, CDNs). */

const CACHE_NAME = "rafiq-v1";

const APP_SHELL = [
  "/rafiq-al-muthakara/",
  "/rafiq-al-muthakara/index.html",
  "/rafiq-al-muthakara/manifest.webmanifest",
  "/rafiq-al-muthakara/icons/icon-192.png",
  "/rafiq-al-muthakara/icons/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(keys.map((key) => (key !== CACHE_NAME ? caches.delete(key) : null)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  // Only same-origin GET requests. Everything else (YouTube embeds, CDNs,
  // POSTs, user data) is left alone and never cached.
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isNavigation =
    req.mode === "navigate" ||
    (req.headers.get("accept") || "").includes("text/html");

  if (isNavigation) {
    // Network-first for HTML: updates reach users safely when online,
    // cached app shell is the fallback when offline.
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          return res;
        })
        .catch(() =>
          caches.match(req).then((cached) => cached || caches.match("/rafiq-al-muthakara/index.html"))
        )
    );
    return;
  }

  const path = url.pathname;
  const isShellAsset =
    path === "/rafiq-al-muthakara/manifest.webmanifest" ||
    path === "/rafiq-al-muthakara/icons/icon-192.png" ||
    path === "/rafiq-al-muthakara/icons/icon-512.png";

  if (isShellAsset) {
    // Cache-first for the manifest and icons (rarely change, safe offline).
    event.respondWith(
      caches.match(req).then(
        (cached) =>
          cached ||
          fetch(req).then((res) => {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
            return res;
          })
      )
    );
  }
  // Any other same-origin request (e.g. future local files): network only,
  // no caching, so nothing unexpected is stored.
});
