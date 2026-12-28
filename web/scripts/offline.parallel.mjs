// `npm run test:offline`: offline.check.mjs in five parts side by side, each with its own Chrome and server.
// With ONLY set it is one plain run. Full serial run, if ever needed: node scripts/offline.check.mjs
import { spawn } from "node:child_process"
import { constants, cpSync, mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"

const script = path.join(import.meta.dirname, "offline.check.mjs")
const began = Date.now(), secs = () => `${Math.round((Date.now() - began) / 1000)}s`
const run = (name, env) => new Promise((done) => {
  const child = spawn(process.execPath, [script], { env: { ...process.env, ...env } })
  let out = ""
  child.stdout.on("data", (d) => (out += d)); child.stderr.on("data", (d) => (out += d))
  child.on("close", (code) => { console.log(`${code === 0 ? "✓" : "✗"} ${name} — ${secs()}`); done({ out, code }) })
})

if (process.env.ONLY) {
  spawn(process.execPath, [script], { stdio: "inherit" }).on("close", (code) => (process.exitCode = code ?? 1))
} else {
  // Update rewrites sw.js, so it gets its own copy of the build.
  const tmp = mkdtempSync(path.join(tmpdir(), "offline-dist-"))
  cpSync(path.join(import.meta.dirname, "../dist"), tmp, { recursive: true, mode: constants.COPYFILE_FICLONE })
  const parts = ["home,topics page", "a topic,saved", "vachanamrut,satsang,tab bar", "update"]
  const results = await Promise.all([
    ...parts.map((ONLY, i) => run(ONLY, { ONLY, OFFLINE_TEST_PORT: String(4201 + i), ...(ONLY === "update" && { OFFLINE_DIST: tmp }) })),
    run("computer + anything new", { SKIP: parts.join(), OFFLINE_TEST_PORT: "4205" }), // a new section is never left out
  ])
  rmSync(tmp, { recursive: true, force: true })
  for (const r of results) console.log(r.out)
  const ok = results.every((r) => r.code === 0)
  console.log(ok ? `Offline OK ✅ (all parts, ${secs()})` : "Offline NOT OK ❌ — fix before deploying (see the parts above).")
  process.exitCode = ok ? 0 : 1
}
