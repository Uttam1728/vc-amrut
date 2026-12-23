// Self-check for the owner's feedback ping (real SQL on an in-memory database, nothing is sent):
//   npx esbuild src/feedback.check.ts --bundle --platform=node --format=esm | node --input-type=module -
import assert from "node:assert"
import { readFileSync } from "node:fs"
import { DatabaseSync } from "node:sqlite"
import { pingFeedback } from "./index"

const db = new DatabaseSync(":memory:")
db.exec(readFileSync("../web/schema.sql", "utf8"))
const DB = { prepare: (sql: string) => ({ bind: (...v: unknown[]) => ({
  run: async () => db.prepare(sql).run(...(v as never[])),
  all: async () => ({ results: db.prepare(sql).all(...(v as never[])) }),
}) }) }
const sent: { to: string; title: string; body: string }[] = []
let status = 201
const ping = () => pingFeedback({ DB, VAPID_PRIVATE: "" } as never, (async (_e: unknown, s: { endpoint: string }, p: { notification: { title: string; body: string } }) => {
  sent.push({ to: s.endpoint, ...p.notification })
  return new Response(null, { status })
}) as never)
const add = (kind: string, message: string, name: string | null) =>
  db.prepare("INSERT INTO feedback (kind, message, name) VALUES (?, ?, ?)").run(kind, message, name)

db.exec("INSERT INTO push_subs (endpoint, p256dh, auth, owner) VALUES ('owner', 'k', 'a', 1), ('reader', 'k', 'a', 0)")

await ping()
assert.equal(sent.length, 0) // no feedback: no ping
add("mistake", "x".repeat(500), null)
add("suggestion", "hello", "Milan")
await ping()
await ping() // still open the next day: reminded again
assert.equal(sent.length, 2)
assert.ok(sent[1].title.startsWith("2 ") && sent[1].body.startsWith("#2 સૂચન · Milan: hello\n#1 ") && sent[1].body.length < 130)
db.exec("UPDATE feedback SET resolved = 1 WHERE id = 2")
status = 500
await ping() // a failed send doesn't throw
status = 201
assert.ok(sent[2].title.startsWith("1 ") && !sent[2].body.includes("hello")) // resolved one is gone
db.exec("UPDATE feedback SET resolved = 1")
await ping()
assert.equal(sent.length, 3) // all resolved: quiet
assert.ok(sent.every((s) => s.to === "owner")) // never a reader
console.log("feedback ping ok")
