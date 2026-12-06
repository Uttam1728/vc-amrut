// node scripts/widget.check.mjs — checks the iPhone widget's logic (public/widget.js) outside Scriptable.
import assert from "node:assert"
import { readFileSync } from "node:fs"

const mod = { exports: {} }
new Function("module", readFileSync(new URL("../public/widget.js", import.meta.url), "utf8"))(mod)
const { allItems, todays, slotOf, themeOf, streak, iso } = mod.exports

const day = (s) => new Date(`${s}T10:00:00`)
assert.equal(streak([], day("2026-12-06")), 0)
assert.equal(streak(["2026-12-04", "2026-12-05"], day("2026-12-06")), 2, "not read yet today: yesterday's streak survives")
assert.equal(streak(["2026-12-04", "2026-12-05", "2026-12-06"], day("2026-12-06")), 3)
assert.equal(streak(["2026-12-03", "2026-12-05"], day("2026-12-06")), 1, "gap breaks the streak")
assert.equal(iso(new Date(2026, 0, 31)), "2026-01-31")
assert.deepEqual([0, 4, 5, 8, 9, 13, 17, 21, 23].map(slotOf), [4, 4, 0, 0, 1, 2, 3, 4, 4])
assert.deepEqual([4, 5, 11, 12, 17, 18].map(themeOf), ["night", "morning", "morning", "afternoon", "afternoon", "night"])

const data = JSON.parse(readFileSync(new URL("../public/subtopics.json", import.meta.url), "utf8"))
const picks = todays(allItems(data), new Date())
assert.equal(new Set(picks.map((p) => p.quote.text)).size, 5, "five different quotes")
console.log("widget ok — today's 5 (should match the app's Today tab):")
for (const p of picks) console.log(" ", p.quote.vach, "·", p.topic)
