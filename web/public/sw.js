// Offline-first: once the app has loaded, it works with no network at all.
//
// The build (vite.config.ts → precacheList) fills in VERSION and PRECACHE: every file of that build.
// Install saves all of them in one go — if any file fails, the install fails and the phone keeps the
// previous version, which is still complete. A version only takes over once it is fully on the phone,
// so a half-downloaded update can never leave the app blank offline.
const VERSION = "dev"
const PRECACHE = []
const CACHE = `vq-${VERSION}`

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE)
      // cache: "reload" — straight from the server, never a stale copy from the browser's HTTP cache
      .then((c) => c.addAll((PRECACHE.length ? PRECACHE : ["/"]).map((u) => new Request(u, { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("vq-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener("fetch", (e) => {
  const req = e.request
  const url = new URL(req.url)
  if (req.method !== "GET" || url.origin !== location.origin) return
  if (url.searchParams.has("check") || url.pathname.startsWith("/api/")) return // update check and feedback: network only

  e.respondWith((async () => {
    const cache = await caches.open(CACHE)
    // Pages: the saved app shell, instantly — no waiting on a weak signal. New versions arrive through
    // the worker update (main.tsx reloads once the new version is fully saved).
    if (req.mode === "navigate") {
      const shell = await cache.match("/")
      if (shell) return shell
    }
    const hit = await cache.match(req, { ignoreSearch: req.mode === "navigate" })
    if (hit) return hit
    // Not saved (e.g. the very first visit, before the worker was ready): fetch it and keep it.
    const res = await fetch(req)
    if (res.ok) cache.put(req, res.clone()).catch(() => {})
    return res
  })())
})
