// Self-check for /api/admin: who gets in, and marking feedback done (made-up Google keys, in-memory database).
//   node scripts/admin.check.ts
import assert from "node:assert"
import { readFileSync } from "node:fs"
import { DatabaseSync } from "node:sqlite"
import { onRequestDelete, onRequestGet, onRequestPost } from "../functions/api/admin.ts"

const db = new DatabaseSync(":memory:")
db.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf8"))
db.exec("INSERT INTO feedback (kind, message) VALUES ('mistake', 'one'), ('other', 'two')")
const DB = { prepare: (sql: string) => ({ bind: (...v: never[]) => ({
  run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...v).changes) } }),
  all: async () => ({ results: db.prepare(sql).all(...v) }),
  first: async () => db.prepare(sql).get(...v) ?? null,
}) }) }
const env = { DB, GOOGLE_CLIENT_ID: "client", ADMIN_EMAIL: "Owner@example.com" } as never

const RSA = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }
const google = await crypto.subtle.generateKey(RSA, true, ["sign", "verify"]), stranger = await crypto.subtle.generateKey(RSA, true, ["sign", "verify"])
const jwk = { ...(await crypto.subtle.exportKey("jwk", google.publicKey)), kid: "k1" }
globalThis.fetch = (async () => Response.json({ keys: [jwk] })) as never
const enc = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url")
async function jwt(claims = {}, key = google.privateKey, alg = "RS256") {
  const body = `${enc({ alg, kid: "k1" })}.${enc({ aud: "client", iss: "https://accounts.google.com", exp: Date.now() / 1000 + 60, email: "owner@example.com", email_verified: true, ...claims })}`
  return `${body}.${Buffer.from(await crypto.subtle.sign(RSA.name, key, new TextEncoder().encode(body))).toString("base64url")}`
}
const req = (method: string, body?: unknown, cookie = "", q = "") =>
  ({ env, request: new Request(`https://x.test/api/admin${q}`, { method, body: body ? JSON.stringify(body) : undefined, headers: cookie ? { cookie } : {} }) })
const post = (body: unknown, cookie?: string) => onRequestPost(req("POST", body, cookie))
const login = async (...a: Parameters<typeof jwt>) => (await post({ credential: await jwt(...a) })).status

assert.equal(await login({}, stranger.privateKey), 401) // not signed by Google
assert.equal(await login({}, google.privateKey, "none"), 401)
assert.equal(await login({ aud: "another-app" }), 401)
assert.equal(await login({ iss: "https://evil.test" }), 401)
assert.equal(await login({ exp: Date.now() / 1000 - 1 }), 401)
assert.equal(await login({ email_verified: false }), 401)
assert.equal(await login({ email: "someone@example.com" }), 403)
assert.equal((await post({ credential: "junk" })).status, 401)
assert.equal((await onRequestPost({ ...req("POST", { credential: await jwt() }), env: { DB, GOOGLE_CLIENT_ID: "client" } as never })).status, 403) // no ADMIN_EMAIL set
assert.equal(db.prepare("SELECT COUNT(*) AS n FROM admin_sessions").get()!.n, 0)

const page = await onRequestGet(req("GET"))
assert.ok(page.status === 200 && !(await page.text()).includes("NONCE"))
assert.equal((await onRequestGet(req("GET", undefined, "", "?data"))).status, 401)
assert.equal((await post({ id: 1, resolved: true })).status, 401)
assert.equal((await post({ id: 1, resolved: true }, `admin=${"0".repeat(64)}`)).status, 401)

const cookie = (await post({ credential: await jwt() })).headers.get("set-cookie")!.split(";")[0]
const list = async () => (await (await onRequestGet(req("GET", undefined, cookie, "?data"))).json()) as { feedback: { id: number; resolved: number }[] }
assert.equal((await post({ id: 1, resolved: true }, cookie)).status, 200)
assert.deepEqual((await list()).feedback.map((f) => [f.id, f.resolved]), [[2, 0], [1, 1]])
assert.equal((await post({ id: 1, resolved: false }, cookie)).status, 200)
assert.equal((await list()).feedback[1].resolved, 0)
db.exec("UPDATE admin_sessions SET expires = datetime('now', '+1 day')")
await list() // a visit renews the 90 days
assert.ok(db.prepare("SELECT expires > datetime('now', '+89 days') AS ok FROM admin_sessions").get()!.ok)
assert.equal((await post({ id: 99, resolved: true }, cookie)).status, 404)
assert.equal((await post({ id: "1", resolved: true }, cookie)).status, 400)
await onRequestDelete(req("DELETE", undefined, cookie))
assert.equal((await post({ id: 1, resolved: true }, cookie)).status, 401) // signed out
console.log("admin ok")
