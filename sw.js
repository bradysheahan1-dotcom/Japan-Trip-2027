// Newest copy when online, saved copy when offline or slow. No version to bump here:
// every successful load refreshes the saved copy.
const CACHE = "japan-trip";
const FILES = ["./", "index.html", "style.css", "trip.js", "app.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png"];
self.addEventListener("install", e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.searchParams.has("check") || url.pathname.endsWith(".ics")) return;
  const key = e.request.mode === "navigate" ? "./" : e.request;
  const fresh = fetch(e.request.mode === "navigate" ? url.href : e.request, { cache: "no-cache" }).then(async r => {
    if (r.ok) await (await caches.open(CACHE)).put(key, r.clone());
    return r;
  });
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith((async () => {
    const saved = await caches.match(key, { ignoreSearch: true });
    if (!saved) return fresh;
    const slow = new Promise(res => setTimeout(() => res(saved), 3000));
    return Promise.race([fresh.then(r => (r.ok ? r : saved)).catch(() => saved), slow]);
  })());
});
