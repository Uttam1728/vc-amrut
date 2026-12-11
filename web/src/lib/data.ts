import { useSyncExternalStore } from "react"
import { type Item, type Quote, quoteKey } from "@/lib/store"

type Subtopic = { name: string; count: number | null; quotes?: Quote[] }
export type Data = Record<string, Subtopic[]>
/** A group of cards on screen. `items` is undefined while a topic hasn't been scraped yet. */
export type Section = { name: string; items?: Item[]; vach?: boolean } // vach: a saved Vachanamrut, shown in Saved but not in its "all"

export const HOME = "હોમ · Home"
export const TOPICS = "વિષયો · Topics" // tab only: the last topic you read
export const TODAY = "આજનાં અમૃત બિંદુ · Today"
export const TODAY_COUNT = 5

/** Today's quotes: the same five for everyone on a given day, spread across the whole collection. */
export function todays(all: Item[]) {
  const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5)
  const picks: Item[] = []
  // stepping by a large prime visits every quote before repeating, so the five are always different
  for (let j = 0; picks.length < Math.min(TODAY_COUNT, all.length); j++) picks.push(all[(day * 7919 + j * 104729) % all.length])
  return picks
}
export const FAV = "♥ પસંદગી · Favorites"
export const SAVED = "સાચવેલાં · Saved"
export const ALL = "બધા"
export const VACHS = "વચનામૃત · Vachanamrut"
export const SAVED_VACHS = "સાચવેલાં"

/** The book's sections by Vachanamrut number (anirdesh's numbering; 263 is unused, the extra ones are 264–274). */
const EXTRA = "વધારાનાં"
export const BOOK: [string, number, number][] = [
  ["ગઢડા પ્રથમ", 1, 78], ["સારંગપુર", 79, 96], ["કારિયાણી", 97, 108], ["લોયા", 109, 126], ["પંચાળા", 127, 133],
  ["ગઢડા મધ્ય", 134, 200], ["વરતાલ", 201, 220], ["અમદાવાદ", 221, 223], ["ગઢડા અંત્ય", 224, 262], [EXTRA, 264, 274],
]
export const asciiDigits = (s: string) => s.replace(/[૦-૯]/g, (d) => String("૦૧૨૩૪૫૬૭૮૯".indexOf(d)))
const guDigits = (n: number | string) => String(n).replace(/[0-9]/g, (d) => "૦૧૨૩૪૫૬૭૮૯"[+d]) // toLocaleString("gu-IN") isn't reliable everywhere
export const vachRoute = (n: number) => `v${n}`
export const vachNo = (t?: string) => (t && /^v\d+$/.test(t) ? Number(t.slice(1)) : 0)
/** 250 → ["ગઢડા અંત્ય ૨૭", "૨૭", title]; the extra ones carry their name in the title ("જેતલપુર ૧: …"). */
export function vachLabel(n: number): [string, string, string] {
  const sec = BOOK.find(([, a, b]) => n >= a && n <= b)
  const title = titles[n] ?? ""
  if (!sec) return [String(n), String(n), title]
  if (sec[0] === EXTRA) {
    const [name, ...rest] = title.split(": ")
    return [name, name, rest.join(": ")]
  }
  const num = guDigits(n - sec[1] + 1)
  return [`${sec[0]} ${num}`, num, title]
}
/** "ગઢડા પ્રથમ ૧" → "ગ. પ્ર. ૧" (the source's codes); the extra ones get the same style. */
const CODES = (): Record<string, string> => ({ ...Object.fromEntries(Object.entries(PLACES).map(([k, v]) => [v, k])), જેતલપુર: "જે.", અશ્લાલી: "અશ્લાલી" })
export const shortCode = (full: string) => {
  const m = full.match(/^(.*?)\s*([૦-૯]*)$/)!
  const code = CODES()[m[1]] // a function: PLACES is declared further down
  return code ? `${code} ${m[2]}`.trim() : full
}
export let lastVach = 0 // the Vachanamrut last opened, so its list can scroll back to it
export const setLastVach = (n: number) => { lastVach = n } // imports are read-only, so TopicView sets it through here
/** Vachanamrut number → its amrut bindu, by topic. */
export type ByVach = Map<number, Map<string, Item[]>>
export const vachItems = (ts: Map<string, Item[]>) => [...new Map([...ts.values()].flat().map((i) => [quoteKey(i.quote), i])).values()]
export const vachCount = (byVach: ByVach, n: number) => (byVach.has(n) ? vachItems(byVach.get(n)!).length : 0)

// "ગ. મ. ૬૫" → "ગઢડા મધ્ય ૬૫" — the short codes the source uses, spelled out for students.
const PLACES: Record<string, string> = {
  "ગ. પ્ર.": "ગઢડા પ્રથમ", "ગ. મ.": "ગઢડા મધ્ય", "ગ. અં.": "ગઢડા અંત્ય", "લો.": "લોયા", "વર.": "વરતાલ",
  "સા.": "સારંગપુર", "કા.": "કારિયાણી", "પં.": "પંચાળા", "અમ.": "અમદાવાદ",
}
export const vachName = (v: string) => {
  const m = v.match(/^(.*?)\s*([૦-૯0-9]+)$/)
  return m && PLACES[m[1]] ? `${PLACES[m[1]]} ${m[2]}` : v
}

/** Vachanamrut titles by number, e.g. 114 → "સંગશુદ્ધિનું" (from anirdesh.com's index). */
// kept on globalThis so a dev hot-reload of this file doesn't blank them while the loaded data stays on screen
export const titles: Record<string, string> = ((globalThis as { vachTitles?: Record<string, string> }).vachTitles ??= {})

export const vachUrl = (n: number) => `https://www.anirdesh.com/vachanamrut/index.php?format=gu&vachno=${n}`
export const total = (subs: Subtopic[]) => subs.reduce((n, s) => n + (s.count ?? 0), 0)
const az = (a: string, b: string) => a.localeCompare(b, "gu")
export const sortAZ = (d: Data): Data =>
  Object.fromEntries(Object.keys(d).sort(az).map((t) => [t, [...d[t]].sort((x, y) => az(x.name, y.name))]))
export const sectionCount = (secs: Section[]) => secs.reduce((n, s) => n + (s.items?.length ?? 0), 0)

const desktopQuery = matchMedia("(min-width: 768px)")
export const useDesktop = () =>
  useSyncExternalStore(
    (cb) => (desktopQuery.addEventListener("change", cb), () => desktopQuery.removeEventListener("change", cb)),
    () => desktopQuery.matches,
  )

// Images: Wikimedia Commons, CC BY-SA 4.0, © BAPS Swaminarayan Sanstha. Credits are shown in Home's About section.
export const IMAGES = {
  sabha: { src: "/img/sabha.jpg", alt: "ગઢડામાં લીમડા નીચે ભગવાન સ્વામિનારાયણ પરમહંસોને વચનામૃત કહે છે", credit: "https://commons.wikimedia.org/wiki/File:Vachanamrut_Cover_Image.jpg" },
  manuscript: { src: "/img/manuscript.jpg", alt: "વચનામૃતની મૂળ હસ્તપ્રત", credit: "https://commons.wikimedia.org/wiki/File:Manuscript.jpg" },
  mahant: { src: "/img/mahant-swami.jpg", alt: "મહંત સ્વામી મહારાજ વચનામૃતનું નિરૂપણ કરે છે", credit: "https://commons.wikimedia.org/wiki/File:Mahant_Swami_Maharaj_discoursing_on_the_Vachanamrut.jpg" },
}
