// Always try for the newest calendar; use the saved copy only when offline
const CACHE = "cal27-v1";
const FILES = ["./", "manifest.webmanifest", "icon-192.png", "icon-512.png"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("cal27-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return;
  const page = r.mode === "navigate", key = page ? "./" : r;
  const store = caches.open(CACHE).catch(() => null);
  const fresh = fetch(page ? new Request("./", {cache: "no-cache"}) : r);
  // Finish saving the new copy even if the saved one was shown first
  e.waitUntil(fresh.then(async res => {
    if (!res.ok) return;
    const copy = res.clone(), c = await store;
    if (c) await c.put(key, copy);
  }).catch(() => {}));
  e.respondWith((async () => {
    const c = await store, saved = c && await c.match(key).catch(() => null);
    if (!saved) return fresh;
    // On a very slow connection, show the saved copy after 4 seconds
    const slow = new Promise(ok => setTimeout(ok, 4000, saved));
    try { const res = await Promise.race([fresh, slow]); return res.ok ? res : saved; } catch (_) { return saved; }
  })());
});
