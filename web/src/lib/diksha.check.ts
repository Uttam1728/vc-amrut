// Run from web/: node src/lib/diksha.check.ts — Satsang Diksha's data is whole, SD_GROUPS matches
// data/diksha-topics.json, and the book chooser's written counts match the data files.
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { BOOK_CARDS } from "./books.ts"
import { type Card, SD_GROUPS, SD_TOTAL, dikshaData } from "./diksha.ts"
import { canonicalQuotes } from "./today.ts"
import { vatoData } from "./vato.ts"

const read = (f: string) => JSON.parse(readFileSync(new URL(f, import.meta.url), "utf8"))
const cards: Card[] = read("../../../data/diksha.json")
const listed: { name: string; topics: string[] }[] = read("../../../data/diksha-topics.json").groups

// every shlok 1–315 on exactly one card, in order, with its verse and meaning
let next = 1
for (const c of cards) {
  assert.equal(c.from, next, `gap or repeat at shlok ${next}`)
  assert.equal(c.shlok.length, c.to - c.from + 1, `verse count, shlok ${c.from}`)
  assert.ok(c.text.trim() && c.topics.length, `empty card ${c.from}`)
  next = c.to + 1
}
assert.equal(next - 1, SD_TOTAL)

assert.deepEqual(SD_GROUPS, listed.map((g) => [g.name, g.topics]))
const sd = dikshaData(cards)
assert.deepEqual(Object.keys(sd).sort(), SD_GROUPS.flatMap(([, t]) => t).sort(), "topics on cards ≠ listed topics")

const vach = read("../../../data/subtopics.json")
const vato = read("../../../data/vato.json").vato
const yg: string[][] = read("../yogi-gita.json")
const counts = {
  vach: [Object.keys(vach).length, canonicalQuotes(vach).length],
  sv: [Object.keys(vatoData(vato).data).length, vato.length],
  yg: [yg.length, yg.flat().length],
  sd: [Object.keys(sd).length, SD_TOTAL],
}
for (const b of BOOK_CARDS) assert.deepEqual([b.topics, b.count], counts[b.id], `chooser counts for ${b.id}`)
console.log(`Satsang Diksha OK: ${cards.length} cards, ${SD_TOTAL} shloks, ${Object.keys(sd).length} topics; chooser counts match`)
