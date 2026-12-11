// Today's 5 amrut bindu — the same for everyone on a given day, worked out on the phone (no server, works offline).
//
// Like a deck of cards: shuffle every quote once, deal 5 a day until the deck is used up, then shuffle again
// (a different order each round). So every quote is shown once before any repeats (1635 quotes → 327 days a round),
// and the 5 of one day never share a topic. The shuffle is seeded by the round number, not truly random,
// so every phone gets the same deck.

const PER_DAY = 5

/** Days since 1970 in the phone's local time: the day changes at local midnight. */
export const localDay = (now = new Date()) => Math.floor((now.getTime() - now.getTimezoneOffset() * 6e4) / 864e5)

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
  // Walk the days in order; a card whose topic is already in its day swaps with the next later card that fits.
  for (let start = 0; start + PER_DAY <= d.length; start += PER_DAY)
    for (let k = start; k < start + PER_DAY; k++) {
      const taken = new Set(d.slice(start, k).map((x) => x.topic))
      if (!taken.has(d[k].topic)) continue
      const swap = d.findIndex((x, m) => m > k && m >= start + PER_DAY && !taken.has(x.topic))
      if (swap > 0) [d[k], d[swap]] = [d[swap], d[k]]
    }
  return d
}

let cached: { key: string; deck: unknown[] } | undefined
/** The 5 quotes for `day` (default: today). `all` must be in the same order on every phone (it is: sorted data). */
export function todaysPicks<T extends { topic: string }>(all: T[], day = localDay()): T[] {
  if (all.length <= PER_DAY) return all.slice()
  const daysPerRound = Math.floor(all.length / PER_DAY) // a few left-over quotes per round get dealt in later, reshuffled rounds
  const round = Math.floor(day / daysPerRound)
  const key = `${round}:${all.length}`
  if (cached?.key !== key) cached = { key, deck: deck(all, round) }
  const start = (day % daysPerRound) * PER_DAY
  return (cached.deck as T[]).slice(start, start + PER_DAY)
}
