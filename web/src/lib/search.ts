// Gujarati search: topic names, then subtopic names, then the quotes. In each: the exact word (3), the word with an
// ending (2: માનને, માનનો), other words that start with it (1: માને) — never સમાન, વર્તમાન. Among quotes with the exact
// word, those filed under a matching topic or subtopic come first (4). English letters work the same way (translit.ts).
// Used by App (results) and Highlight.

import { isLatin, latinHits, matches } from "./translit.ts"

const LETTER = "[\\p{L}\\p{M}\\p{N}\\u200c\\u200d]" // \p{M}: Gujarati vowel signs are part of the word
// No lookbehind: iPhones before iOS 16.4 can't read it.
const startsWord = (q: string) => `(^|[^\\p{L}\\p{M}\\p{N}\\u200c\\u200d])(${q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`
// Plural ો, then the common case endings. ponytail: a fixed list; a rare ending only ranks lower, it's still found.
const ENDING = "(ો?(ને|નો|ની|નું|ના|નાં|નાથી|માં|માંથી|થી|પણ|વાળ\\p{M}*)|ો)"

/** Split text at each place q starts a word: [before, q, between, q, after]. If it never does, at q anywhere. */
export function splitAt(text: string, q: string): string[] {
  const out: string[] = []
  let from = 0
  if (isLatin(q)) {
    for (const { at, end } of latinHits(text, q)) if (at >= from) (out.push(text.slice(from, at), text.slice(at, end)), (from = end))
    return [...out, text.slice(from)]
  }
  for (const m of text.matchAll(new RegExp(startsWord(q), "gu"))) {
    const at = m.index + m[1].length
    out.push(text.slice(from, at), q)
    from = at + q.length
  }
  if (!out.length) return text.split(q).flatMap((p, i) => (i ? [q, p] : [p]))
  return [...out, text.slice(from)]
}

type Q = { text: string; shlok?: string }
type Topics<T extends Q> = Record<string, { name: string; quotes?: T[] }[]>
export type Found<T> = {
  topics: string[]
  subs: { topic: string; sub: string }[]
  results: { topic: string; sub: string; quote: T; where: string[] }[]
}

export function search<T extends Q>(data: Topics<T>, q: string, key: (quote: T) => string): Found<T> {
  const start = new RegExp(startsWord(q), "u"), whole = new RegExp(`${startsWord(q)}(?!${LETTER})`, "u")
  const ending = new RegExp(`${startsWord(q)}${ENDING}(?!${LETTER})`, "u")
  const find = (score: (text: string) => number, scoreText = score): Found<T> => {
    const best = <I>(items: [number, I][]) => items.filter(([n]) => n).sort((a, b) => b[0] - a[0]).map(([, i]) => i)
    const hits = new Map<string, [number, Found<T>["results"][number]]>() // a quote filed in two places shows once
    const subs: [number, { topic: string; sub: string }][] = []
    for (const [topic, list] of Object.entries(data))
      for (const s of list) {
        subs.push([score(s.name), { topic, sub: s.name }])
        const about = score(topic) > 1 || score(s.name) > 1
        for (const quote of s.quotes ?? []) {
          let n = Math.max(scoreText(quote.text), quote.shlok ? scoreText(quote.shlok) : 0)
          if (!n) continue
          if (n === 3 && about) n = 4
          const hit = hits.get(key(quote)), where = `${topic} › ${s.name}`
          if (hit) {
            hit[1].where.push(where)
            if (n > hit[0]) (hit[0] = n, Object.assign(hit[1], { topic, sub: s.name, quote })) // show it from its best place
          }
          else hits.set(key(quote), [n, { topic, sub: s.name, quote, where: [where] }])
        }
      }
    return { topics: best(Object.keys(data).map((t) => [score(t), t])), subs: best(subs), results: best([...hits.values()]) }
  }
  const some = (f: Found<T>) => f.topics.length || f.subs.length || f.results.length
  if (isLatin(q)) {
    const found = find((t) => latinHits(t, q).reduce((n, h) => Math.max(n, h.score), 0))
    return some(found) ? found : find((t) => (matches(t, q) ? 1 : 0), () => 0) // other spellings: names only
  }
  const found = find((t) => (t.includes(q) ? (whole.test(t) ? 3 : ending.test(t) ? 2 : start.test(t) ? 1 : 0) : 0))
  // nothing starts with it: letters anywhere, so a search is never emptier than it has to be
  return some(found) ? found : find((t) => (t.includes(q) ? 1 : 0))
}
