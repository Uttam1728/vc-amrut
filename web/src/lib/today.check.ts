// Run: node src/lib/today.check.ts — checks today's 5 on the real quotes, over two full rounds.
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { localDay, todaysPicks } from "./today.ts"

type Q = { vachno: number; text: string }
const data: Record<string, { quotes?: Q[] }[]> = JSON.parse(readFileSync(new URL("../../../data/subtopics.json", import.meta.url), "utf8"))
const seen = new Map<string, { topic: string; key: string }>()
for (const [topic, subs] of Object.entries(data).sort(([a], [b]) => a.localeCompare(b)))
  for (const s of subs) for (const q of s.quotes ?? []) { const key = `${q.vachno}|${q.text.slice(0, 60)}`; if (!seen.has(key)) seen.set(key, { topic, key }) }
const all = [...seen.values()]
const perRound = Math.floor(all.length / 5)

const today = localDay()
const round0 = today - (today % perRound) // first day of the current round
for (let r = 0; r < 2; r++) {
  const shown = new Set<string>()
  for (let d = 0; d < perRound; d++) {
    const picks = todaysPicks(all, round0 + r * perRound + d)
    assert.equal(picks.length, 5)
    assert.equal(new Set(picks.map((p) => p.topic)).size, 5, `day ${d} of round ${r}: two quotes from one topic`)
    for (const p of picks) { assert.ok(!shown.has(p.key), `repeat within a round: ${p.key}`); shown.add(p.key) }
  }
  assert.equal(shown.size, perRound * 5, "not every quote shown in a round")
}
// Same day → same 5 (every phone agrees); the next round is a different order.
assert.deepEqual(todaysPicks(all, today), todaysPicks([...all], today))
assert.notDeepEqual(todaysPicks(all, round0).map((p) => p.key), todaysPicks(all, round0 + perRound).map((p) => p.key))
console.log(`today's 5 OK: ${all.length} quotes, every one shown once per ${perRound}-day round, never two from one topic on a day, new order each round`)
