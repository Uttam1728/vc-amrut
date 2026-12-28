// /api/push — the daily 9 AM reminder's subscriptions, kept in D1 (Cloudflare Pages Function).
// POST  { endpoint, keys: { p256dh, auth }, book } → turn on (or refresh) this browser's reminder for that book
// DELETE { endpoint, book }                         → turn that book's reminder off (the row goes once all are off)
// book: "vach" (9:00 Vachanamrut, the default — older app versions send none) or "sv" / "yg" / "sd" (9:05).
// Stores only the browser's push address and its keys — no name, no phone number. push-worker/ sends to these.
type D1 = { prepare(sql: string): { bind(...v: unknown[]): { run(): Promise<unknown>; first<T>(): Promise<T | null> } } }
type Ctx = { request: Request; env: { DB: D1 } }

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })
const b64url = /^[A-Za-z0-9_-]+$/

async function hash(s: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 16)
}
async function read(request: Request) {
  try { return (await request.json()) as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown }; book?: unknown } } catch { return null }
}
const column = (book: unknown) => book === "yg" ? "yg" : book === "sv" ? "sv" : book === "sd" ? "sd" : "vach"
/** A real push service address: https, sensible length. (Browsers only hand out https endpoints.) */
function endpointOf(v: unknown) {
  try {
    const u = new URL(String(v))
    return u.protocol === "https:" && u.href.length <= 1000 ? u.href : null
  } catch { return null }
}

export async function onRequestPost({ request, env }: Ctx) {
  const body = await read(request)
  const endpoint = endpointOf(body?.endpoint)
  const p256dh = String(body?.keys?.p256dh ?? ""), auth = String(body?.keys?.auth ?? "")
  if (!endpoint || !b64url.test(p256dh) || p256dh.length > 200 || !b64url.test(auth) || auth.length > 100)
    return json({ error: "bad subscription" }, 400)

  // At most 10 new subscriptions per device per hour. Only a salted hash of the IP is stored.
  const ipHash = await hash(`vq-push|${request.headers.get("CF-Connecting-IP") ?? ""}`)
  const recent = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM push_subs WHERE ip_hash = ? AND created_at > datetime('now', '-1 hour')",
  ).bind(ipHash).first<{ n: number }>()
  if ((recent?.n ?? 0) >= 10) return json({ error: "too many" }, 429)

  const book = column(body?.book)
  await env.DB.prepare(
    `INSERT INTO push_subs (endpoint, p256dh, auth, ip_hash, vach, sv, yg, sd) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, fails = 0,
       vach = MAX(vach, excluded.vach), sv = MAX(sv, excluded.sv), yg = MAX(yg, excluded.yg), sd = MAX(sd, excluded.sd)`,
  ).bind(endpoint, p256dh, auth, ipHash, Number(book === "vach"), Number(book === "sv"), Number(book === "yg"), Number(book === "sd")).run()
  return json({ ok: true })
}

export async function onRequestDelete({ request, env }: Ctx) {
  const body = await read(request)
  const endpoint = endpointOf(body?.endpoint)
  if (!endpoint) return json({ error: "bad request" }, 400)
  // the column name comes from this fixed choice, never from the request text
  await env.DB.prepare(`UPDATE push_subs SET ${column(body?.book)} = 0 WHERE endpoint = ?`).bind(endpoint).run()
  await env.DB.prepare("DELETE FROM push_subs WHERE endpoint = ? AND vach = 0 AND sv = 0 AND yg = 0 AND sd = 0").bind(endpoint).run()
  return json({ ok: true })
}
