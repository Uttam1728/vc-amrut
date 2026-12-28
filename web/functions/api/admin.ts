// /api/admin — the owner's dashboard: all feedback, mark done (Cloudflare Pages Function).
// Under /api/ so sw.js never serves the app instead.
// GET                     → the page (no data in it, anyone may load it)
// GET ?data               → { feedback, reminders } for the admin; else 401 { clientId }
// POST { credential }     → sign in with a Google ID token; only ADMIN_EMAIL gets a session
// POST { id, resolved }   → mark one done / open again (admin)
// DELETE                  → sign out
// Google sign-in is the family-tree app's (functions/api/me.js there), with sessions in D1.
// Needs GOOGLE_CLIENT_ID (wrangler.toml) and the secret ADMIN_EMAIL (not in this public repo). Missing: nobody gets in.
type D1 = {
  prepare(sql: string): { bind(...v: unknown[]): {
    run(): Promise<{ meta: { changes: number } }>; all<T>(): Promise<{ results: T[] }>; first<T>(): Promise<T | null>
  } }
}
type Env = { DB: D1; GOOGLE_CLIENT_ID?: string; ADMIN_EMAIL?: string }
type Ctx = { request: Request; env: Env }
type Claims = { aud: string; iss: string; exp: number; email?: string; email_verified?: boolean }

const DAYS = 90
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...headers } })
const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("")
const hash = async (s: string) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))
const cookie = (v: string, age: number) => ({ "set-cookie": `admin=${v}; Path=/api/admin; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax` })
const token = (r: Request) => r.headers.get("cookie")?.match(/(?:^|;\s*)admin=([0-9a-f]{64})/)?.[1]
const isAdmin = (email: string | undefined, env: Env) => !!env.ADMIN_EMAIL && email?.toLowerCase() === env.ADMIN_EMAIL.toLowerCase()

/** The email is checked on every request too, so changing ADMIN_EMAIL shuts old sessions out. */
async function signedIn({ request, env }: Ctx) {
  const t = token(request)
  const s = t && (await env.DB.prepare("SELECT email FROM admin_sessions WHERE hash = ? AND expires > datetime('now')").bind(await hash(t)).first<{ email: string }>())
  return !!s && isAdmin(s.email, env)
}

// Checks a Google ID token (JWT) against Google's public keys: signature, audience, issuer, expiry.
let certs: (JsonWebKey & { kid?: string })[] = [] // kept per worker instance; fetched again when Google changes keys
const b64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0))
async function googleUser(credential: string, aud: string): Promise<Claims | null> {
  const [h, p, s] = credential.split(".")
  const parse = (x: string) => JSON.parse(new TextDecoder().decode(b64(x)))
  const head = parse(h) as { alg: string; kid: string }, claims = parse(p) as Claims
  if (head.alg !== "RS256") return null
  if (!certs.some((k) => k.kid === head.kid))
    certs = ((await (await fetch("https://www.googleapis.com/oauth2/v3/certs")).json()) as { keys?: typeof certs }).keys ?? []
  const jwk = certs.find((k) => k.kid === head.kid)
  if (!jwk) return null
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"])
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64(s), new TextEncoder().encode(`${h}.${p}`))
  return ok && claims.aud === aud && ["accounts.google.com", "https://accounts.google.com"].includes(claims.iss)
    && claims.exp * 1000 > Date.now() ? claims : null
}

export async function onRequestGet(ctx: Ctx) {
  const { request, env } = ctx
  if (!new URL(request.url).searchParams.has("data")) {
    const nonce = crypto.randomUUID()
    return new Response(PAGE.replace(/NONCE/g, nonce), { headers: {
      "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex",
      // the accounts.google.com parts are what Google's sign-in button needs
      "content-security-policy": `default-src 'none'; script-src 'nonce-${nonce}' https://accounts.google.com/gsi/client; style-src 'unsafe-inline' https://accounts.google.com/gsi/style; connect-src 'self' https://accounts.google.com/gsi/; frame-src https://accounts.google.com/gsi/; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
    } })
  }
  if (!(await signedIn(ctx))) return json({ clientId: env.GOOGLE_CLIENT_ID ?? null }, 401)
  const { results: feedback } = await env.DB.prepare(
    "SELECT id, created_at, kind, message, name, quote, resolved FROM feedback ORDER BY id DESC LIMIT ?",
  ).bind(500).all()
  const subs = await env.DB.prepare("SELECT COUNT(*) AS n FROM push_subs WHERE vach = ? OR sv = 1 OR yg = 1 OR sd = 1").bind(1).first<{ n: number }>()
  const t = token(request)! // each visit starts the 90 days again, so an owner who uses it stays signed in
  await env.DB.prepare("UPDATE admin_sessions SET expires = datetime('now', ?) WHERE hash = ?").bind(`+${DAYS} days`, await hash(t)).run()
  return json({ feedback, reminders: subs?.n ?? 0 }, 200, cookie(t, DAYS * 86400))
}

export async function onRequestPost(ctx: Ctx) {
  const { request, env } = ctx
  const body = (await request.json().catch(() => null)) as { credential?: unknown; id?: unknown; resolved?: unknown } | null
  if (typeof body?.credential === "string") {
    const g = env.GOOGLE_CLIENT_ID ? await googleUser(body.credential, env.GOOGLE_CLIENT_ID).catch(() => null) : null
    if (!g?.email || g.email_verified !== true) return json({ error: "sign-in failed" }, 401)
    if (!isAdmin(g.email, env)) return json({ error: "not admin" }, 403)
    const t = hex(crypto.getRandomValues(new Uint8Array(32)))
    await env.DB.prepare("DELETE FROM admin_sessions WHERE expires < datetime(?)").bind("now").run()
    await env.DB.prepare("INSERT INTO admin_sessions (hash, email, expires) VALUES (?, ?, datetime('now', ?))").bind(await hash(t), g.email, `+${DAYS} days`).run()
    return json({ ok: true }, 200, cookie(t, DAYS * 86400))
  }
  if (!(await signedIn(ctx))) return json({ error: "sign in" }, 401)
  if (!Number.isInteger(body?.id) || typeof body?.resolved !== "boolean") return json({ error: "bad request" }, 400)
  const r = await env.DB.prepare("UPDATE feedback SET resolved = ? WHERE id = ?").bind(body.resolved ? 1 : 0, body.id).run()
  return r.meta.changes ? json({ ok: true }) : json({ error: "not found" }, 404)
}

export async function onRequestDelete({ request, env }: Ctx) {
  const t = token(request)
  if (t) await env.DB.prepare("DELETE FROM admin_sessions WHERE hash = ?").bind(await hash(t)).run()
  return json({ ok: true }, 200, cookie("", 0))
}

// Feedback is written by strangers: the script only ever puts it on the page with textContent.
const PAGE = `<!doctype html>
<html lang="gu">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>ઍડમિન · અમૃત બિંદુ</title>
<style>
  :root { color-scheme: light dark; --bg: light-dark(#faf6ef, #17130f); --card: light-dark(#fff, #221c16); --text: light-dark(#2b2118, #f3eadf);
    --dim: light-dark(#6f6153, #b3a494); --line: light-dark(#e8dece, #3a3027); --accent: light-dark(#b45309, #f59e3d); --on: light-dark(#fff, #1d140a) }
  body { margin: 0 auto; max-width: 40rem; padding: calc(1rem + env(safe-area-inset-top)) 1rem calc(2rem + env(safe-area-inset-bottom));
    background: var(--bg); color: var(--text); font: 1rem/1.55 system-ui, "Noto Sans Gujarati", sans-serif }
  a { color: var(--accent); display: inline-block; padding: .6rem 0 }
  h1 { font-size: 1.5rem; margin: .25rem 0 1rem }
  h2 { font-size: 1rem; color: var(--dim); margin: 1.75rem 0 .5rem }
  article { background: var(--card); border: 1px solid var(--line); border-radius: 1rem; padding: 1rem; margin: .75rem 0 }
  article.done p { color: var(--dim) }
  small { color: var(--dim); display: block }
  p { margin: .5rem 0; white-space: pre-wrap; overflow-wrap: anywhere }
  button { font: inherit; font-weight: 600; min-height: 44px; padding: 0 1.1rem; margin-top: .5rem; border-radius: 999px; cursor: pointer;
    border: 1px solid var(--accent); background: var(--accent); color: var(--on) }
  .done button { background: none; color: var(--accent) }
  button:disabled { opacity: .5 }
  [hidden] { display: none !important }
  nav { display: flex; justify-content: space-between; align-items: center }
  .link { border: 0; background: none; color: var(--accent); margin: 0; padding: 0; font-weight: 400 }
  #google { margin: 1rem 0; min-height: 44px; color-scheme: light }
  #google:empty { display: none }
  #stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: .6rem }
  #stats div { background: var(--card); border: 1px solid var(--line); border-radius: 1rem; padding: .7rem .9rem }
  #stats b { font-size: 1.5rem; line-height: 1.2 }
</style>
<nav><a href="/">‹ એપ</a><button id="out" class="link" hidden>સાઇન આઉટ</button></nav>
<h1>ઍડમિન</h1>
<div id="status" role="status">લોડ થાય છે…</div>
<div id="google"></div>
<section id="stats" hidden></section>
<main id="list"></main>
<script nonce="NONCE">
  const $ = (id) => document.getElementById(id)
  const KIND = { mistake: "ભૂલ", suggestion: "સૂચન" }
  const el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text ?? "", className: cls ?? "" })
  const send = (method, body) => fetch("/api/admin", { method, body: body && JSON.stringify(body) })
  const say = (text) => { $("status").textContent = text }
  const fail = (e) => say(e instanceof TypeError ? "ઇન્ટરનેટ નથી. ફરી પ્રયત્ન કરો." : e.message)
  const error = (r) => new Error("કંઈક ભૂલ થઈ (" + r.status + "). ફરી પ્રયત્ન કરો.")

  function card(f) {
    const a = el("article", "", f.resolved ? "done" : "")
    const when = new Date(f.created_at.replace(" ", "T") + "Z").toLocaleString("gu-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })
    a.append(el("small", ["#" + f.id, KIND[f.kind] ?? "અન્ય", f.name, when].filter(Boolean).join(" · ")), el("p", f.message))
    if (f.quote) a.append(el("small", f.quote))
    const b = el("button", f.resolved ? "ફરી ખોલો" : "✓ પૂરું થયું")
    b.onclick = async () => {
      b.disabled = true
      try {
        const r = await send("POST", { id: f.id, resolved: !f.resolved })
        if (!r.ok && r.status !== 401) throw error(r)
        await load()
      } catch (e) { b.disabled = false; fail(e) }
    }
    a.append(b)
    return a
  }
  async function load() {
    try {
      const r = await fetch("/api/admin?data")
      if (r.status === 401) return signIn((await r.json()).clientId)
      if (!r.ok) throw error(r)
      const { feedback, reminders } = await r.json()
      localStorage.setItem("admin", "1") // only shows the link on Home (home.tsx); it opens nothing by itself
      const open = feedback.filter((f) => !f.resolved), done = feedback.filter((f) => f.resolved)
      $("google").replaceChildren()
      $("out").hidden = $("stats").hidden = false
      $("stats").replaceChildren(...[[open.length, "બાકી"], [done.length, "પૂરા"], [reminders, "રિમાઇન્ડર ચાલુ"]].map(([n, label]) => {
        const d = el("div"); d.append(el("b", n), el("small", label)); return d
      }))
      say(open.length ? "" : "બધા પ્રતિભાવ પૂરા થયા 🙏")
      $("list").replaceChildren(...open.map(card), ...(done.length ? [el("h2", "પૂરા થયેલા"), ...done.map(card)] : []))
    } catch (e) { fail(e) }
  }
  function signIn(clientId) {
    $("out").hidden = $("stats").hidden = true
    $("list").replaceChildren()
    if (!clientId) return say("Google સાઇન ઇન હજી ગોઠવ્યું નથી.")
    say("ઍડમિનના Google ખાતાથી સાઇન ઇન કરો.")
    if ($("google").childElementCount) return
    const s = document.createElement("script")
    s.src = "https://accounts.google.com/gsi/client"
    s.onload = () => {
      google.accounts.id.initialize({ client_id: clientId, callback: async ({ credential }) => {
        try {
          const r = await send("POST", { credential })
          if (r.ok) return load()
          say(r.status === 403 ? "આ ખાતું ઍડમિન નથી." : "સાઇન ઇન ન થયું. ફરી પ્રયત્ન કરો.")
        } catch (e) { fail(e) }
      } })
      google.accounts.id.renderButton($("google"), { theme: "outline", size: "large", shape: "pill" })
    }
    s.onerror = () => say("Google સાઇન ઇન લોડ ન થયું. ઇન્ટરનેટ તપાસો.")
    document.head.append(s)
  }
  $("out").onclick = async () => { try { await send("DELETE"); localStorage.removeItem("admin"); location.reload() } catch (e) { fail(e) } }
  load()
  document.addEventListener("visibilitychange", () => { if (!document.hidden && !$("out").hidden) load() })
</script>
</html>
`
