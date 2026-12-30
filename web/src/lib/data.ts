import { useSyncExternalStore } from "react"
import { type Item, type Quote, bookOf, quoteKey, readBook } from "@/lib/store"
import { type Card, SD_BASE, SD_TOTAL, cardNo, dikshaData } from "@/lib/diksha"
import { BV_BASE, type Lesson, brahmavidyaData, dayOf, lessonOn, yearName, yearOf } from "@/lib/brahmavidya"
import { type Vat, SV_BASE, SV_OTHER, guDigits, vatoData } from "@/lib/vato"
import { canonicalQuotes, todaysPicks } from "@/lib/today"
import { PLACES, vachName } from "@/lib/vach"

// ── The book being read (Vachanamrut, Swamini Vato or Satsang Diksha). App remounts on a switch, so reading it while rendering is enough. ──
export const isSV = (vachno: number) => bookOf(vachno) === "sv"
export const isSD = (vachno: number) => bookOf(vachno) === "sd"
export const isBV = (vachno: number) => bookOf(vachno) === "bv"
const VACH_WORDS = { prev: "પાછલું અમૃત બિંદુ", next: "આગલું અમૃત બિંદુ", list: "બધાં અમૃત બિંદુઓની યાદી", one: "અમૃત બિંદુ", unit: "અમૃત બિંદુ", today: "આજનાં અમૃત બિંદુ", name: "વચનામૃત", app: "અમૃત બિંદુ", en: "Vachanamrut", tab: "વચનામૃત", pages: "વચનામૃત", sub: "પેટા વિષય" }
const SV_WORDS = { prev: "પાછલી વાત", next: "આગલી વાત", list: "બધી વાતોની યાદી", one: "વાત", unit: "વાતો", today: "આજની વાતો", name: "સ્વામીની વાતો", app: "સ્વામીની વાતો", en: "Swamini Vato", tab: "પ્રકરણ", pages: "વાતો", sub: "પ્રકરણ" }
const SD_WORDS = { prev: "પાછલો શ્લોક", next: "આગલો શ્લોક", list: "બધા શ્લોકોની યાદી", one: "શ્લોક", unit: "કાર્ડ", today: "આજના શ્લોક", name: "સત્સંગ દીક્ષા", app: "સત્સંગ દીક્ષા", en: "Satsang Diksha", tab: "શ્લોક", pages: "શ્લોક", sub: "વિભાગ" } // counted in cards: one card can hold a few shloks
const BV_WORDS = { prev: "પાછલો પાઠ", next: "આગલો પાઠ", list: "બધા પાઠની યાદી", one: "પાઠ", unit: "પાઠ", get today() { return lessonOn() ? "આજના દિવસે" : "આજના પાઠ" }, name: "બ્રહ્મવિદ્યાનો પાઠ", app: "બ્રહ્મવિદ્યાનો પાઠ", en: "Brahmavidya", tab: "પાઠ", pages: "પાઠ", sub: "ધનુર્માસ" }
const WORDS = { vach: VACH_WORDS, sv: SV_WORDS, sd: SD_WORDS, bv: BV_WORDS }
/** Words that change with the book: one quote / a count of them ("અમૃત બિંદુ" / "વાત", "વાતો"), Today, its name, the app's name, the third tab, what its pages and subtopics are called. */
export const L = () => location.pathname==="/yogi-gita" ? {...SV_WORDS, today:"આજની પ્રેરણા",tab:"આજની પ્રેરણા", name:"યોગી ગીતા",app:"યોગી ગીતા",en:"Yogi Gita",one:"કાર્ડ",unit:"કાર્ડ",list:"બધાં કાર્ડની યાદી",prev:"પાછલું કાર્ડ",next:"આગલું કાર્ડ"} : WORDS[readBook()]
/** "વચનામૃત ગઢડા પ્રથમ ૧" / "સ્વામીની વાતો ૧/૭": a quote's full reference, by the book it comes from (Saved mixes both). */
export const refName = (q: Quote) => q.vachno<0 && q.vach.startsWith("3-") ? "યોગી ગીતા · "+["પાંચ વાર્તા", "ભક્તિમાં ત્રણ વિઘ્ન", "માહાત્મ્યે યુક્ત ભક્તિ", "મુદ્દો ૧", "મુદ્દો ૨", "મુદ્દો ૩", "મુદ્દો ૪", "મુદ્દો ૫", "મુદ્દો ૬", "મુદ્દો ૭"][q.no-1] : q.vachno<0 ? "યોગી ગીતા · "+["જીવન ભાવના","હૃદયની વાતો","પ્રાર્થના","મુદ્દો","નિવેદન","હસ્તલિખિત પત્ર"][Number(q.vach.split("-")[0])]+" "+guDigits(q.no) : isBV(q.vachno) ? `બ્રહ્મવિદ્યાનો પાઠ ${q.vach}` : isSD(q.vachno) ? `સત્સંગ દીક્ષા ${q.vach}` : isSV(q.vachno) ? `સ્વામીની વાતો ${q.vach}` : `વચનામૃત ${vachName(q.vach)}`

type Subtopic = { name: string; count: number | null; quotes?: Quote[] }
export type Data = Record<string, Subtopic[]>
/** A group of cards on screen. `items` is undefined while a topic hasn't been scraped yet. */
export type Section = { name: string; items?: Item[]; vach?: boolean } // vach: a saved Vachanamrut, shown in Saved but not in its "all"

export const HOME = "હોમ · Home"
export const TOPICS = "વિષયો · Topics" // tab only: the last topic you read
export const TODAY = "આજનાં અમૃત બિંદુ · Today"
export const TODAY_COUNT = 5

/** Today's quotes: the same five for everyone on a given day — every quote once before any repeats (see today.ts). */
export const todays = (data: Data): Item[] => {
  // Brahmavidya in Dhanurmas: what he wrote on this date, every year, newest first. The rest of the year: five, like every book.
  const n = isBV(Object.values(data)[0]?.[0]?.quotes?.[0]?.vachno ?? 0) ? lessonOn() : 0
  return n ? Object.entries(data).flatMap(([topic, [s]]) => (s.quotes ?? []).filter((q) => q.no === n).map((quote) => ({ topic, sub: s.name, quote }))) : todaysPicks(canonicalQuotes(data))
}
/** In Dhanurmas, Brahmavidya's Today is one date across the years, so each card names its full date. */
export const onThisDay = (items: Item[]) => !!lessonOn() && !!items[0] && isBV(items[0].quote.vachno)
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
/** Swamini Vato's prakarans, filled in when its data loads: ["પ્રકરણ ૧", 11001, 11342], … */
export const SV_PARTS: [string, number, number][] = []
/** Satsang Diksha has no chapters: its shloks, fifty at a time. */
const SD_PARTS = Array.from({ length: Math.ceil(SD_TOTAL / 50) }, (_, k): [string, number, number] => {
  const from = k * 50 + 1, to = Math.min(SD_TOTAL, from + 49)
  return [`શ્લોક ${cardNo({ from, to })}`, SD_BASE + from, SD_BASE + to]
})
/** The book's sections for the third tab: Vachanamrut places, Swamini Vato prakarans, or shloks 1–50, 51–100… */
/** Brahmavidya's years, newest first, filled in when its data loads. */
export const BV_PARTS: [string, number, number][] = []
export const parts = () => ({ vach: BOOK, sv: SV_PARTS, sd: SD_PARTS, bv: BV_PARTS })[readBook()]
export const asciiDigits = (s: string) => s.replace(/[૦-૯]/g, (d) => String("૦૧૨૩૪૫૬૭૮૯".indexOf(d)))
export { guDigits, SV_OTHER }
export const vachRoute = (n: number) => `v${n}`
export const prakaranRoute = (n: number) => `p${n}`
export const isPrakaran = (t: string) => /^p\d+$/.test(t) || vachNo(t) > SV_BASE
export const vachNo = (t?: string) => (t && /^[vp]\d+$/.test(t) ? Number(t.slice(1)) : 0)
/** Swamini Vato vat's opening words, shown as its "title" in the prakaran list (kept apart from `titles`: cards already show the text). */
export const snippets: Record<number, string> = {}
const sdNo: Record<number, string> = {} // Satsang Diksha: 30004 → "૪–૫"
/** 250 → ["ગઢડા અંત્ય ૨૭", "૨૭", title]; the extra ones carry their name in the title ("જેતલપુર ૧: …").
 *  Swamini Vato: 11007 → ["પ્રકરણ ૧ · વાત ૭", "૧/૭", opening words]. */
export function vachLabel(n: number): [string, string, string] {
  if (isBV(n)) return [`પાઠ ${guDigits(n % 100)}, ${yearName(yearOf(n))}`, guDigits(n % 100), snippets[n] ?? ""]
  if (isSD(n)) { const no = sdNo[n] ?? guDigits(n - SD_BASE); return [`શ્લોક ${no}`, no, snippets[n] ?? ""] }
  if (isSV(n)) {
    const p = guDigits(Math.floor((n - SV_BASE) / 1000)), no = guDigits(n % 1000)
    return [`પ્રકરણ ${p} · વાત ${no}`, `${p}/${no}`, snippets[n] ?? ""]
  }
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
  const sv = full.match(/^પ્રકરણ (\S+) · વાત (\S+)$/)
  if (sv) return `${sv[1]}/${sv[2]}`
  if (full.startsWith("પાઠ ")) return full.slice(4).split(",")[0]
  if (full.startsWith("શ્લોક ")) return full.slice(6)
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

export { vachName } // shared with the reminder sender

/** Vachanamrut titles by number, e.g. 114 → "સંગશુદ્ધિનું" (from anirdesh.com's index). */
// kept on globalThis so a dev hot-reload of this file doesn't blank them while the loaded data stays on screen
export const titles: Record<string, string> = ((globalThis as { vachTitles?: Record<string, string> }).vachTitles ??= {})

export const vachUrl = (n: number) => n<0 ? "/yogi-gita?section="+["jivan_bhavana","hrudayni_vato","prarthana","sunrut","nivedan","patro"][Math.floor(-n/100)] : `https://www.anirdesh.com/vachanamrut/index.php?format=gu&vachno=${n}`
export const total = (subs: Subtopic[]) => subs.reduce((n, s) => n + (s.count ?? 0), 0)
const az = (a: string, b: string) => a.localeCompare(b, "gu", { numeric: true }) // "પ્રકરણ ૨" before "પ્રકરણ ૧૦"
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
  sabha: { src: "/img/sabha.webp", alt: "ગઢડામાં લીમડા નીચે ભગવાન સ્વામિનારાયણ પરમહંસોને વચનામૃત કહે છે", credit: "https://commons.wikimedia.org/wiki/File:Vachanamrut_Cover_Image.jpg" },
  manuscript: { src: "/img/manuscript.webp", alt: "વચનામૃતની મૂળ હસ્તપ્રત", credit: "https://commons.wikimedia.org/wiki/File:Manuscript.jpg" },
  mahant: { src: "/img/mahant-swami.webp", alt: "મહંત સ્વામી મહારાજ વચનામૃતનું નિરૂપણ કરે છે", credit: "https://commons.wikimedia.org/wiki/File:Mahant_Swami_Maharaj_discoursing_on_the_Vachanamrut.jpg" },
}
// Swamini Vato: two crops of one painting — Wikimedia Commons, Sadhu Amrutvijaydas, CC BY-SA 3.0.
const SV_CREDIT = "https://commons.wikimedia.org/wiki/File:Gunatitanad_Swami.jpg"
const SV_IMAGES: typeof IMAGES = {
  sabha: { src: "/img/gunatitanand.webp", alt: "અક્ષરબ્રહ્મ ગુણાતીતાનંદ સ્વામી", credit: SV_CREDIT },
  manuscript: IMAGES.manuscript, // the same manuscript as the Vachanamrut
  mahant: { src: "/img/gunatitanand-full.webp", alt: "અક્ષરબ્રહ્મ ગુણાતીતાનંદ સ્વામી વાતો કરે છે", credit: SV_CREDIT },
}
const MAHANT_CREDIT = IMAGES.mahant.credit
const SD_IMAGES: typeof IMAGES = {
  sabha: { src: IMAGES.mahant.src, alt: "મહંત સ્વામી મહારાજ", credit: MAHANT_CREDIT },
  manuscript: IMAGES.manuscript,
  mahant: { src: IMAGES.mahant.src, alt: "સત્સંગ દીક્ષાના રચયિતા મહંત સ્વામી મહારાજ", credit: MAHANT_CREDIT },
}
const BV_PHOTO = { src: "/img/mahant-writing.webp", alt: "મહંત સ્વામી મહારાજ લખે છે", credit: "https://www.baps.org" }
const BV_IMAGES: typeof IMAGES = { sabha: BV_PHOTO, manuscript: BV_PHOTO, mahant: BV_PHOTO }
/** This book's pictures: the Home banner (sabha), the strip on Today's card (manuscript), the About card (mahant). */
export const images = () => ({ vach: IMAGES, sv: SV_IMAGES, sd: SD_IMAGES, bv: BV_IMAGES })[readBook()]
export const imageCredit = () => (readBook() === "bv" ? "© BAPS Swaminarayan Sanstha" : readBook() === "sv" ? "Sadhu Amrutvijaydas · CC BY-SA 3.0 · Wikimedia Commons" : "© BAPS Swaminarayan Sanstha · CC BY-SA 4.0 · Wikimedia Commons")

/**
 * Swamini Vato in the app's shape (see lib/vato.ts), plus what only the app needs: each vat's opening words
 * for the prakaran list, and the prakarans for the third tab.
 */
export function vatoToData({ vato }: { vato: Vat[] }): Data {
  const { data, size } = vatoData(vato)
  for (const v of vato) snippets[SV_BASE + v.p * 1000 + v.no] = v.text.split(" ").slice(0, 8).join(" ") + "…"
  SV_PARTS.splice(0, SV_PARTS.length, ...[...size].sort(([a], [b]) => a - b).map(([p, n]) => [`પ્રકરણ ${guDigits(p)}`, SV_BASE + p * 1000 + 1, SV_BASE + p * 1000 + n] as [string, number, number]))
  return data
}

/** Satsang Diksha in the app's shape (see lib/diksha.ts), plus each card's opening words and number for the shlok list. */
export function dikshaToData(cards: Card[]): Data {
  for (const c of cards) {
    snippets[SD_BASE + c.from] = c.text.replace(/\n/g, " ").split(" ").slice(0, 9).join(" ") + "…"
    sdNo[SD_BASE + c.from] = cardNo(c)
  }
  return dikshaData(cards)
}

/** Brahmavidya in the app's shape (see lib/brahmavidya.ts), plus each lesson's words and the years for the lesson list. */
export function brahmavidyaToData(lessons: Lesson[]): Data {
  const data = brahmavidyaData(lessons)
  for (const [, [s]] of Object.entries(data)) for (const q of s.quotes) snippets[q.vachno] = q.text.replace(/\n/g, " ")
  BV_PARTS.splice(0, BV_PARTS.length, ...Object.entries(data).map(([name, [s]]) => [name, s.quotes[0].vachno, s.quotes[s.quotes.length - 1].vachno] as [string, number, number]))
  return data
}
export { BV_BASE, dayOf }
