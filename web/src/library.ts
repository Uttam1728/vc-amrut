import { createQuoteLinks } from "./lib/quoteLinks"
import { type BookId, type Item, quoteKey, readBook, setBook, setRouteEncoder } from "./lib/store"
import {
  type Data,
  type ByVach,
  HOME,
  TOPICS,
  TODAY,
  SAVED,
  VACHS,
  sortAZ,
  titles,
  vatoToData,
  dikshaToData,
  brahmavidyaToData,
  todays,
} from "./lib/data"
import groups from "./yogi-gita.json"
import { localDay, yogiIndexes } from "./lib/today"
export type Book = BookId | "yg"
export const names = ["જીવન ભાવના", "હૃદયની વાતો", "પ્રાર્થના", "સૂનૃત (૭ મુદ્દાઓ)", "નિવેદન", "હસ્તલિખિત પત્ર"]
export const sections: Item[][] = groups.map((texts, g) =>
  texts.map((text, i) => {
    const key = g === 3 ? (i < 3 ? i + 7 : i - 3) : i
    return {
      topic: names[g],
      sub: g === 4 && i === 0 ? "પ્રમુખસ્વામી મહારાજ" : g === 5 ? "મોટું જોવા પાના પર ટૅપ કરો" : "બ્રહ્મસ્વરૂપ યોગીજી મહારાજ",
      quote: { text, no: i + 1, vach: g + "-" + key, vachno: -(g * 100 + key + 1) },
    }
  }),
)
export const ygItems = sections.flat()
export const ygLink = (it: Item) => "/yogi-gita?deck=" + names.indexOf(it.topic) + "&n=" + (it.quote.no - 1)
export function dailyItems() {
  const n = sections[0].length + sections[1].length
  return yogiIndexes(localDay(), n).map(i => ygItems[i])
}
const covers = { vach: "/img/sabha.webp", sv: "/img/gunatitanand.webp", yg: "/yogi-cover.webp", sd: "/img/diksha-title.webp", bv: "/img/mahant-writing.webp" }
const coverCache = new Map<Book, Promise<void>>()
function warmCover(book: Book) {
  const hit = coverCache.get(book)
  if (hit) return hit
  const image = new Image()
  image.src = covers[book]
  const ready = image.decode().catch(() => {
    coverCache.delete(book)
  })
  coverCache.set(book, ready)
  return ready
}
async function prepare(book: Book) {
  const raw: Data =
    book === "yg"
      ? Object.fromEntries(
          names.map((name, g) => [
            name,
            [{ name, count: sections[g].length, quotes: sections[g].map((it) => it.quote) }],
          ]),
        )
      : book === "sv"
        ? vatoToData(await fetch("/vato.json").then((r) => r.json()))
      : book === "sd"
        ? dikshaToData(await fetch("/diksha.json").then((r) => r.json()))
      : book === "bv"
        ? brahmavidyaToData(await fetch("/brahmavidya.json").then((r) => r.json()))
        : await Promise.all(["/subtopics.json", "/vach.json"].map((url) => fetch(url).then((r) => r.json()))).then(
            ([d, t]) => {
              Object.assign(titles, t)
              return d
            },
          )
  const data = book === "yg" || book === "bv" ? raw : sortAZ(raw) // Brahmavidya: years, newest first
  const seen = new Map<string, Item>(),
    byVach: ByVach = new Map()
  if (book !== "yg")
    for (const [topic, subs] of Object.entries(data))
      for (const sub of subs)
        for (const quote of sub.quotes ?? []) {
          if ((quote.text.match(/["“”]/g) ?? []).length % 2) quote.text = quote.text.replace(/\s*["”]\s*$/, "")
          const it = { topic, sub: sub.name, quote },
            key = quoteKey(quote)
          if (!seen.has(key)) seen.set(key, it)
          const map = byVach.get(quote.vachno) ?? byVach.set(quote.vachno, new Map()).get(quote.vachno)!
          const items = map.get(topic) ?? map.set(topic, []).get(topic)!
          if (!items.some((x) => quoteKey(x.quote) === key)) items.push(it)
        }
  const links = createQuoteLinks(data, { home: HOME, topics: TOPICS, today: TODAY, saved: SAVED, vachanamrut: VACHS })
  if (book !== "yg") todays(data)
  return { book, data, links, byVach, unique: book === "yg" ? ygItems : Array.from(seen.values()) }
}
type Model = Awaited<ReturnType<typeof prepare>>
const cache = new Map<Book, Promise<Model>>()
export function load(book: Book) {
  const hit = cache.get(book)
  if (hit) return hit
  const task = prepare(book).catch((err) => {
    cache.delete(book)
    throw err
  })
  cache.set(book, task)
  return task
}
let current: Model | null = null
export const snapshot = () => current
const listeners = new Set<() => void>()
export function subscribe(fn: () => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
/** Brahmavidya's handwriting (1.6 MB) is saved for offline on every phone, even if the book was never opened: today's
 *  lessons at once, the rest quietly after the app itself is saved, newest year first. On data saver, only today's.
 *  Its own cache, so an app update doesn't fetch it again (sw.js reads it). */
let keeping = false
async function keepInk() {
  if (!import.meta.env.PROD || !("caches" in window) || keeping) return
  keeping = true
  try {
    const { data, unique } = await load("bv")
    const cache = await caches.open("ink-1")
    const have = new Set((await cache.keys()).map((r) => new URL(r.url).pathname))
    const save = async (items: Item[]) => {
      const todo = items.map((i) => `/brahmavidya/${i.quote.vachno}.webp`).filter((u) => !have.has(u))
      await Promise.all(Array.from({ length: 4 }, async () => {
        for (let u = todo.shift(); u; u = todo.shift()) {
          have.add(u)
          const res = await fetch(u).catch(() => null) // offline: next time
          if (res?.ok && res.headers.get("content-type")?.startsWith("image/")) await cache.put(u, res).catch(() => {})
        }
      }))
    }
    await save(todays(data))
    if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return
    await navigator.serviceWorker?.ready
    await save(unique)
  } catch { /* private browsing or offline: the pictures still load online */ } finally { keeping = false }
}
let request = 0
export async function selectBook(book: Book, home = true) {
  const id = ++request
  try {
    const [model] = await Promise.all([load(book), warmCover(book)])
    if (id !== request) return
    if (home) history.replaceState(null, "", book === "yg" ? "/yogi-gita" : "/")
    document.documentElement.dataset.edition = book
    current = model
    setRouteEncoder(model.links.shorten)
    if (book !== "yg") setBook(book)
    localStorage.activeBook = book
    listeners.forEach((fn) => fn())
    if (home) dispatchEvent(new HashChangeEvent("hashchange"))
  } catch {
    if (id === request) window.dispatchEvent(new Event("bookerror"))
  }
}
export function initialBook(): Book {
  if (location.pathname === "/yogi-gita") return "yg"
  const hash = new URLSearchParams(location.hash.slice(1))
  const b = hash.get("b")
  if (b === "sv" || b === "sd" || b === "bv") return b
  if (location.hash) return "vach"
  return localStorage.activeBook === "yg" ? "yg" : readBook()
}
export function boot() {
  const first = initialBook()
  if (first === "yg" && location.pathname === "/") history.replaceState(null, "", "/yogi-gita")
  void selectBook(first, false).then(() => {
    for (const b of ["sv", "vach", "yg", "sd", "bv"] as const) void warmCover(b)
    void keepInk()
    addEventListener("online", () => void keepInk())
  })
}
