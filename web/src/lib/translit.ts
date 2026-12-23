// Gujarati → Latin transliteration + loose matching so "nishchay" finds "નિશ્ચય".

const CONS: Record<string, string> = {
  ક: "k", ખ: "kh", ગ: "g", ઘ: "gh", ઙ: "ng", ચ: "ch", છ: "chh", જ: "j", ઝ: "jh", ઞ: "ny",
  ટ: "t", ઠ: "th", ડ: "d", ઢ: "dh", ણ: "n", ત: "t", થ: "th", દ: "d", ધ: "dh", ન: "n",
  પ: "p", ફ: "ph", બ: "b", ભ: "bh", મ: "m", ય: "y", ર: "r", લ: "l", ળ: "l", વ: "v",
  શ: "sh", ષ: "sh", સ: "s", હ: "h",
}
const VOWELS: Record<string, string> = {
  અ: "a", આ: "aa", ઇ: "i", ઈ: "ee", ઉ: "u", ઊ: "oo", ઋ: "ru", એ: "e", ઐ: "ai", ઓ: "o", ઔ: "au", ઍ: "e", ઑ: "o",
}
const MATRAS: Record<string, string> = {
  "ા": "aa", "િ": "i", "ી": "ee", "ુ": "u", "ૂ": "oo", "ૃ": "ru", "ે": "e", "ૈ": "ai", "ો": "o", "ૌ": "au", "ૅ": "e", "ૉ": "o",
}
const VIRAMA = "્"
const MARKS: Record<string, string> = { "ં": "n", "ઁ": "n", "ઃ": "h", "઼": "" }

export function translit(gu: string): string {
  let out = ""
  const chars = [...gu]
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i]
    if (CONS[c] !== undefined) {
      out += CONS[c]
      const next = chars[i + 1]
      if (next === VIRAMA) i++ // half consonant: no vowel
      else if (MATRAS[next] !== undefined) (out += MATRAS[next]), i++
      else out += "a" // inherent vowel
    } else if (VOWELS[c] !== undefined) out += VOWELS[c]
    else if (MARKS[c] !== undefined) out += MARKS[c]
    else if (c >= "૦" && c <= "૯") out += String(c.charCodeAt(0) - 0x0ae6)
    else out += c
  }
  return out
}

// Spelling-agnostic skeleton: drop a/h (schwa + aspiration are spelled inconsistently), fold look-alikes.
export function skeleton(latin: string): string {
  return latin
    .toLowerCase()
    .replace(/ee/g, "i").replace(/oo/g, "u")
    .replace(/w/g, "v").replace(/z/g, "j").replace(/f/g, "p").replace(/q/g, "k").replace(/x/g, "ks")
    .replace(/[^a-z0-9]/g, "")
    .replace(/[ah]/g, "")
    .replace(/(.)\1+/g, "$1")
}

const cache = new Map<string, string>()
const keyOf = (label: string) => {
  let k = cache.get(label)
  if (k === undefined) cache.set(label, (k = skeleton(translit(label))))
  return k
}

// ── English typed for Gujarati, word by word ("man" finds માન and મન, not આત્મનિષ્ઠા) ──
export const isLatin = (q: string) => /[a-z]/i.test(q)

/** Like skeleton, for one word, but keeps what tells short words apart: a first "a" (અમને ≠ મને) and a spoken h (મહાન ≠ માન). */
function wordKey(latin: string): string {
  const w = latin.toLowerCase()
    .replace(/ee/g, "i").replace(/oo/g, "u")
    .replace(/w/g, "v").replace(/z/g, "j").replace(/f/g, "p").replace(/q/g, "k").replace(/x/g, "ks")
    .replace(/ri/g, "ru") // કૃપા: krupa, kripa
    .replace(/jny/g, "gn").replace(/^(gy|jn)/, "gn") // જ્ઞાન: gnan, gyan, jnan
    .replace(/[^a-z0-9]/g, "")
    .replace(/([b-df-gj-np-tv-z])h+/g, "$1")
  return (w[0] === "a" ? "a" : "") + w.replace(/a/g, "") // doubled letters stay: માનને ≠ મને
}
type Word = { at: number; end: number; key: string; long: boolean }
const words = new Map<string, Word[]>() // each text once: searching runs on every key press
const keys = new Map<string, [string, boolean]>()
function wordsOf(text: string): Word[] {
  let list = words.get(text)
  if (!list) {
    list = [...text.matchAll(/[\p{L}\p{M}\p{N}\u200c\u200d]+/gu)].map((m) => {
      let k = keys.get(m[0])
      if (!k) {
        const latin = translit(m[0].replace(/[ઃ\u200c\u200d]/g, "")) // દુઃખ is typed "dukh"
        keys.set(m[0], (k = [wordKey(latin), latin.includes("aa")]))
      }
      return { at: m.index, end: m.index + m[0].length, key: k[0], long: k[1] }
    })
    words.set(text, list)
  }
  return list
}
// ને નો ની નું ના(ં) માં થી નાથી માંથી પણ વાળો…, after an optional plural ો
const ENDING = /^(o?(ne|no|ni|nun|n|mn|ti|nti|mnti|pn|vl.*)|o)$/

/** Where an English query matches in a Gujarati text. score: 3 the word itself, 2 with an ending, 1 a word that starts with it. */
export function latinHits(text: string, query: string): { at: number; end: number; score: number }[] {
  const parts = query.trim().split(/\s+/).map(wordKey).filter(Boolean)
  if (!parts.length) return []
  const list = wordsOf(text), last = parts.length - 1, long = /aa/i.test(query) // "maan" asks for the long sound: માન before મન
  const out = []
  for (let i = 0; i + last < list.length; i++) {
    if (!parts.every((p, j) => (j < last ? list[i + j].key === p : list[i + j].key.startsWith(p)))) continue
    const rest = list[i + last].key.slice(parts[last].length)
    const score = long && !list.slice(i, i + last + 1).some((w) => w.long) ? 1 : !rest ? 3 : ENDING.test(rest) ? 2 : 1
    out.push({ at: list[i].at, end: list[i + last].end, score })
  }
  return out
}

/** Match a Gujarati label against a Gujarati or English query. */
export function matches(label: string, query: string): boolean {
  const q = query.trim()
  if (!q || label.includes(q)) return true
  if (!isLatin(q)) return false
  if (latinHits(label, q).length) return true
  const sq = skeleton(q) // other spellings, words run together: only for longer queries, short ones would match anything
  return sq.length > 3 && keyOf(label).includes(sq)
}
