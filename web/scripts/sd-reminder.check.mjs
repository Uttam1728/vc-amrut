// The reminder API with Satsang Diksha, on an in-memory SQLite: an old database + migrate-sd-reminder.sql,
// then turning books on and off. Run from web/:  node scripts/sd-reminder.check.mjs
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { DatabaseSync } from "node:sqlite"
import { onRequestDelete, onRequestPost } from "../functions/api/push.ts"

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8")
const db = new DatabaseSync(":memory:")
db.exec(read("schema.sql").replace(/^\s*(sd|last_sent_sd)\s.*\n/gm, "")) // as it was before Satsang Diksha
db.exec(read("migrate-sd-reminder.sql"))
const DB = { prepare: (sql) => ({ bind: (...v) => ({
  run: async () => db.prepare(sql).run(...v), first: async () => db.prepare(sql).get(...v) ?? null }) }) }

const endpoint = "https://push.example/abc"
const call = (fn, book) => fn({ env: { DB }, request: new Request("https://app/api/push",
  { method: "POST", body: JSON.stringify({ endpoint, keys: { p256dh: "a", auth: "b" }, book }) }) })
const row = () => db.prepare("SELECT vach, sv, yg, sd FROM push_subs").get()

assert.equal((await call(onRequestPost, "sd")).status, 200)
assert.deepEqual({ ...row() }, { vach: 0, sv: 0, yg: 0, sd: 1 }) // not the Vachanamrut one
await call(onRequestPost, "vach")
await call(onRequestDelete, "sd")
assert.deepEqual({ ...row() }, { vach: 1, sv: 0, yg: 0, sd: 0 })
await call(onRequestPost, "sd")
await call(onRequestDelete, "vach")
assert.equal(row().sd, 1) // the row stays while Satsang Diksha is on
await call(onRequestDelete, "sd")
assert.equal(row(), undefined)
console.log("Satsang Diksha reminder API OK ✅")
