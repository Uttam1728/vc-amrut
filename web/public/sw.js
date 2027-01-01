// Offline-first: once the app has loaded, it works with no network at all.
//
// The build (vite.config.ts → precacheList) fills in VERSION and PRECACHE: every file of that build.
// Install saves all of them in one go — if any file fails, the install fails and the phone keeps the
// previous version, which is still complete. A version only takes over once it is fully on the phone,
// so a half-downloaded update can never leave the app blank offline.
// INTEGRITY holds each file's fingerprint. While a release spreads, some servers still answer with the old page or old
// data (status 200); the browser refuses such a file, the install fails, and the next look for an update tries again.
const VERSION = "dev"
const PRECACHE = []
const INTEGRITY = {}
const CACHE = `vq-${VERSION}`

const books = new Set(["/subtopics.json", "/vato.json", "/diksha.json", "/brahmavidya.json"])
const nativeGzip = typeof DecompressionStream === "function"
function cachePath(path) {
  return nativeGzip && books.has(path) ? path + ".bin" : path
}

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE)
      // cache: "reload" — straight from the server, never a stale copy from the browser's HTTP cache
      .then((c) => c.addAll((PRECACHE.length ? PRECACHE : ["/"]).map(cachePath).map((u) => new Request(u, { cache: "reload", integrity: INTEGRITY[u] ?? "" }))))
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

  // Brahmavidya's handwriting: its own cache, kept across app updates (library.ts fills it once the book is opened).
  if (url.pathname.startsWith("/brahmavidya/")) {
    e.respondWith((async () => {
      const ink = await caches.open("ink-1"), hit = await ink.match(req)
      if (hit) return hit
      const res = await fetch(req)
      if (res.ok && res.headers.get("content-type")?.startsWith("image/")) ink.put(req, res.clone()).catch(() => {})
      return res
    })())
    return
  }

  e.respondWith((async () => {
    const cache = await caches.open(CACHE)
    // Pages: the saved app shell, instantly — no waiting on a weak signal. New versions arrive through
    // the worker update (main.tsx reloads once the new version is fully saved).
    // Only the app's own two addresses: a wrong one gets the server's "not found" page (404.html).
    if (req.mode === "navigate" && ["/", "/yogi-gita"].includes(url.pathname)) {
      const shell = await cache.match("/")
      if (shell) return shell
    }
    // Stream directly to the reader. Never write a second, expanded copy to storage.
    if (nativeGzip && books.has(url.pathname)) {
      const packed = await cache.match(cachePath(url.pathname))
      if (packed) {
        return new Response(packed.body.pipeThrough(new DecompressionStream("gzip")), {
          headers: { "Content-Type": "application/json; charset=utf-8" },
        })
      }
    }
    const hit = await cache.match(req, { ignoreSearch: req.mode === "navigate" })
    if (hit) return hit
    // Not saved (e.g. the very first visit, before the worker was ready): fetch it and keep it.
    const res = await fetch(req)
    // A missing file is answered with the app's page: show it, never save it under that file's name.
    const page = req.mode !== "navigate" && res.headers.get("content-type")?.includes("text/html")
    if (res.ok && !page) cache.put(req, res.clone()).catch(() => {})
    return res
  })())
})

// ── Daily reminder (9 AM, sent by push-worker/) ──────────────────────────────────────────────────────
// The message is in Declarative Web Push form ({ web_push: 8030, notification: {…} }): newer iPhones show it
// themselves even if this worker is asleep; everywhere else this handler shows the same notification.
self.addEventListener("push", (e) => {
  let n = {}
  try { n = e.data?.json().notification ?? {} } catch { /* not JSON: show the default */ }
  e.waitUntil(self.registration.showNotification(n.title || "આજનું અમૃત બિંદુ 🌅", {
    body: n.body || "",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    tag: n.tag || "today", // a newer reminder replaces an unread older one
    lang: "gu",
    data: { url: n.navigate || "/#a=today" },
  }))
})

// Tapping it: bring the open app forward on Today, or open the app there.
self.addEventListener("notificationclick", (e) => {
  e.notification.close()
  const url = new URL(e.notification.data?.url || "/#a=today", location.origin).href
  e.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true })
    const app = open.find((c) => new URL(c.url).origin === location.origin)
    if (app) { await app.focus(); return app.navigate(url).catch(() => {}) }
    return self.clients.openWindow(url)
  })())
})
