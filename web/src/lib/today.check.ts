// Run: node src/lib/today.check.ts — checks today's 5 on the real quotes, over two full rounds.
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { canonicalQuotes, indiaDay, localDay, todaysPicks } from "./today.ts"

type Q = { vachno: number; text: string }
type D = Record<string, { name: string; quotes?: Q[] }[]>
const raw = readFileSync(new URL("../../../data/subtopics.json", import.meta.url), "utf8")
const all = canonicalQuotes(JSON.parse(raw) as D)
const id = (p: { quote: Q }) => `${p.quote.vachno}|${p.quote.text.slice(0, 60)}`
const perRound = Math.floor(all.length / 5)

const today = localDay()
const round0 = today - (today % perRound) // first day of the current round
for (let r = 0; r < 2; r++) {
  const shown = new Set<string>()
  for (let d = 0; d < perRound; d++) {
    const picks = todaysPicks(all, round0 + r * perRound + d)
    assert.equal(picks.length, 5)
    assert.equal(new Set(picks.map((p) => p.topic)).size, 5, `day ${d} of round ${r}: two quotes from one topic`)
    for (const p of picks) { assert.ok(!shown.has(id(p)), `repeat within a round: ${id(p)}`); shown.add(id(p)) }
  }
  assert.equal(shown.size, perRound * 5, "not every quote shown in a round")
}

// Every device agrees: data in a different order (another phone sorting Gujarati its own way) → the same 5.
const reordered = Object.fromEntries(Object.entries(JSON.parse(raw) as D).reverse().map(([t, subs]) => [t, [...subs].reverse()]))
for (const day of [today, today + 1, round0 + perRound + 7])
  assert.deepEqual(todaysPicks(canonicalQuotes(reordered), day).map(id), todaysPicks(all, day).map(id), `day ${day}: order changed the picks`)
// The next round is a different order; the server's India day is a real day number.
assert.notDeepEqual(todaysPicks(all, round0).map(id), todaysPicks(all, round0 + perRound).map(id))
assert.ok(Math.abs(indiaDay() - localDay()) <= 1)
console.log(`today's 5 OK: ${all.length} quotes, every one shown once per ${perRound}-day round, never two from one topic on a day, same 5 whatever order the data comes in`)
