// Run: node src/lib/search.check.ts
import assert from "node:assert"
import { search, splitAt } from "./search.ts"

const quote = (text: string) => ({ text })
const data = {
  "વર્તમાન": [{ name: "સમાન ભાવ", quotes: [quote("વર્તમાનમાં રહેવું"), quote("જે માને તે"), quote("(માન) મૂકવું")] }],
  "માન-અપમાન": [{ name: "માનનો ત્યાગ", quotes: [quote("જે માને તે"), quote("સમાન ભાવ")] }, { name: "નિર્માનીપણું" }],
}
const go = (q: string) => search(data, q, (x) => x.text)

const r = go("માન")
assert.deepEqual(r.topics, ["માન-અપમાન"])
assert.deepEqual(r.subs, [{ topic: "માન-અપમાન", sub: "માનનો ત્યાગ" }])
assert.deepEqual(r.results.map((x) => x.quote.text), ["(માન) મૂકવું", "જે માને તે"]) // exact word first, each quote once
assert.equal(r.results[1].where.length, 2)
assert.deepEqual(go("પમાન").topics, ["માન-અપમાન"]) // starts no word: letters anywhere
assert.equal(go("ઝઝઝ").results.length, 0)
assert.equal(go("(માન)").results.length, 1) // brackets etc. are plain text

const ranked = search({
  "સુખ": [{ name: "ક", quotes: ["માને છે", "માનનો ત્યાગ", "માન મૂકે", "બે જગ્યાએ માન"].map(quote) }],
  "માન": [{ name: "ખ", quotes: ["જેને માન હોય", "બે જગ્યાએ માન"].map(quote) }],
}, "માન", (x) => x.text)
// under the topic માન (also when filed there second), exact word elsewhere, with an ending, another word
assert.deepEqual(ranked.results.map((x) => x.quote.text), ["બે જગ્યાએ માન", "જેને માન હોય", "માન મૂકે", "માનનો ત્યાગ", "માને છે"])

assert.deepEqual(splitAt("સમાન માનને માન", "માન"), ["સમાન ", "માન", "ને ", "માન", ""])
assert.deepEqual(splitAt("સમાન", "માન"), ["સ", "માન", ""])
for (const t of ["સમાન માન", "માન", "કંઈ નહીં"]) assert.equal(splitAt(t, "માન").join(""), t) // no text lost
assert.deepEqual(go("maan").results.map((x) => x.quote.text), go("માન").results.map((x) => x.quote.text)) // English = Gujarati
assert.deepEqual(splitAt("સમાન માનને મૂકે", "man"), ["સમાન ", "માનને", " મૂકે"])
console.log("search ok")
