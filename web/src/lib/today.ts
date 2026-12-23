// Today's 5 amrut bindu — the same for everyone on a given day, worked out on the phone (no server, works offline).
// The 9 AM notification (push-worker/) imports this same file, so it always matches the Today screen.
//
// Like a deck of cards: shuffle every quote once, deal 5 a day until the deck is used up, then shuffle again
// (a different order each round). So every quote is shown once before any repeats (1635 quotes → 327 days a round),
// and the 5 of one day never share a topic. The shuffle is seeded by the round number, not truly random,
// so every phone gets the same deck. No imports: plain Node, the app and the Worker all run it.

const PER_DAY = 5

// Yogi Gita draws its daily cards from જીવન ભાવના and હૃદયની વાતો.
export function yogiIndexes(day: number, count: number) {
  return Array.from({ length: PER_DAY }, (_, i) => (day * PER_DAY + i * 17) % count)
}

type Quote = { vachno: number; text: string }
type Sub<Q extends Quote> = { name: string; quotes?: Q[] }
export type Pick<Q extends Quote> = { topic: string; sub: string; quote: Q }

/** Days since 1970 in the phone's local time: the day changes at local midnight. */
export const localDay = (now = new Date()) => Math.floor((now.getTime() - now.getTimezoneOffset() * 6e4) / 864e5)
/** The same, in India time (for the server, which runs in UTC). */
export const indiaDay = (now = Date.now()) => Math.floor((now + 330 * 6e4) / 864e5)

/** Quotes cut out of dialogue keep the speech's closing quote mark with no opening one (86 on the source) — drop it. */
export const cleanText = (t: string) => ((t.match(/["“”]/g) ?? []).length % 2 ? t.replace(/\s*["”]\s*$/, "") : t)
const key = (q: Quote) => `${q.vachno}|${cleanText(q.text).slice(0, 60)}`
const byCode = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0) // fixed order: not the phone's language rules

const canon = new WeakMap<object, unknown>()
/** Every quote once, in an order that is the same on every phone and on the server (some quotes sit under two topics). */
export function canonicalQuotes<Q extends Quote>(data: Record<string, Sub<Q>[]>): Pick<Q>[] {
  const hit = canon.get(data)
  if (hit) return hit as Pick<Q>[]
  const seen = new Map<string, Pick<Q>>()
  for (const topic of Object.keys(data).sort(byCode))
    for (const s of [...data[topic]].sort((a, b) => byCode(a.name, b.name)))
      for (const quote of s.quotes ?? []) if (!seen.has(key(quote))) seen.set(key(quote), { topic, sub: s.name, quote })
  const all = [...seen.entries()].sort(([a], [b]) => byCode(a, b)).map(([, p]) => p)
  canon.set(data, all)
  return all
}

/** A small seeded random number generator (mulberry32): same seed → same numbers on every phone. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** This round's deck: a seeded shuffle, then fixed up so no day's 5 share a topic. */
function deck<T extends { topic: string }>(all: T[], round: number): T[] {
  const d = [...all]
  const rand = seeded(round + 1)
  for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [d[i], d[j]] = [d[j], d[i]] }
  // Walk the days in order; a card whose topic is already in its day swaps with the next later card that fits —
  // or, near the end of the deck where none is left, with a card of an earlier day that stays all-different too.
  const dayOf = (m: number) => m - (m % PER_DAY)
  const topicsOf = (m: number, skip: number) => d.slice(dayOf(m), dayOf(m) + PER_DAY).filter((_, o) => dayOf(m) + o !== skip).map((x) => x.topic)
  for (let start = 0; start + PER_DAY <= d.length; start += PER_DAY)
    for (let k = start; k < start + PER_DAY; k++) {
      const taken = new Set(d.slice(start, k).map((x) => x.topic))
      if (!taken.has(d[k].topic)) continue
      let swap = d.findIndex((x, m) => m >= start + PER_DAY && !taken.has(x.topic))
      if (swap < 0) {
        const mine = new Set(topicsOf(k, k))
        swap = d.findIndex((x, m) => m < start && !mine.has(x.topic) && !topicsOf(m, m).includes(d[k].topic))
      }
      if (swap >= 0) [d[k], d[swap]] = [d[swap], d[k]]
    }
  return d
}

const rounds=new WeakMap<unknown[],{round:number;deck:unknown[]}>()
/** The 5 quotes for `day` (default: today). Pass `canonicalQuotes(data)` so every device starts from the same list. */
export function todaysPicks<T extends { topic: string }>(all: T[], day = localDay()): T[] {
  if (all.length <= PER_DAY) return all.slice()
  const daysPerRound = Math.floor(all.length / PER_DAY) // a few left-over quotes per round get dealt in later, reshuffled rounds
  const round = Math.floor(day / daysPerRound)
  let cached=rounds.get(all)
  if(cached?.round!==round){cached={round,deck:deck(all,round)};rounds.set(all,cached)}
  const start = (day % daysPerRound) * PER_DAY
  return (cached.deck as T[]).slice(start, start + PER_DAY)
}
