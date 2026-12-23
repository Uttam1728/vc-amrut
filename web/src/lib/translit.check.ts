// Run: node src/lib/translit.check.ts
import assert from "node:assert"
import { latinHits, matches, translit } from "./translit.ts"

assert.equal(translit("નિશ્ચય"), "nishchaya")
assert.equal(translit("ભક્તિ"), "bhakti")
for (const [gu, en] of [
  ["ભગવાનનો નિશ્ચય", "nishchay"],
  ["ભગવાનનો નિશ્ચય", "bhagwan"],
  ["ભગવાનનો નિશ્ચય", "bhagavaan no"],
  ["આત્મનિષ્ઠા", "atmanishtha"],
  ["આત્યંતિક કલ્યાણ (મોક્ષ)", "moksh"],
  ["કલ્યાણ", "kalyan"],
  ["વૈરાગ્ય", "vairagya"],
  ["ઉપાસના", "upasana"],
  ["સત્સંગ", "satsang"],
  ["ભક્તિ", "ભક્તિ"],
]) assert.ok(matches(gu, en), `${gu} should match ${en}`)
assert.ok(!matches("ભક્તિ", "upasana"))
assert.ok(!matches("કલ્યાણ", "zzz"))
for (const [gu, en] of [["જ્ઞાન", "gnan"], ["જ્ઞાન", "gyan"], ["દુઃખ", "dukh"], ["સ્વામિનારાયણ", "swaminarayan"], ["મહિમા", "mahima"], ["અક્ષરધામ", "akshardham"], ["ભગવાનનો", "bhagwan"], ["કૃપા", "kripa"], ["કૃપા", "krupa"], ["હરિ", "hari"], ["માનને", "manne"], ["ઉત્તમ", "uttam"]])
  assert.ok(latinHits(gu, en).length, `${gu} should match ${en}`)
const best = (gu: string, en: string) => Math.max(0, ...latinHits(gu, en).map((h) => h.score))
assert.deepEqual(["માન", "મન", "માનને", "મનુષ્ય", "આત્મનિષ્ઠા", "સમાન", "અમને", "મહાન"].map((w) => best(w, "man")), [3, 3, 2, 1, 0, 0, 0, 0])
assert.deepEqual(["માન", "મન"].map((w) => best(w, "maan")), [3, 1])
assert.ok(!matches("આત્મનિષ્ઠા", "man") && matches("માન", "man"))
console.log("translit ok")
