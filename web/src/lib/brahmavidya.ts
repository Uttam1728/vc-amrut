// Brahmavidya: Mahant Swami Maharaj's Dhanurmas messages, one a day from 16 December to 14 January, since 2016.
// A card is his handwriting (web/public/brahmavidya/<vachno>.webp, only its shape) with the typed words below.
// vachno = 40000 + years since 2016 × 100 + the lesson's number, clear of Satsang Diksha's (up to 30315).
import { guDigits } from "./vato.ts"

export const BV_BASE = 40000
export type Lesson = { y: number; n: number; text: string; w: number; h: number }
type Quote = { no: number; vach: string; vachno: number; text: string; ink: [number, number] }

const FIRST = 2016
export const yearName = (y: number) => `${guDigits(y)}-${guDigits(String(y + 1).slice(2))}`
export const yearOf = (vachno: number) => FIRST + Math.floor((vachno - BV_BASE) / 100)
/** Lesson 1 is 16 December, lesson 17 is 1 January. */
export const dayOf = (n: number) => (n <= 16 ? `${guDigits(n + 15)} ડિસેમ્બર` : `${guDigits(n - 16)} જાન્યુઆરી`)
/** The lesson written on this day of the year, or 0 outside Dhanurmas. */
export const lessonOn = (d = new Date()) => {
  const n = d.getMonth() === 11 ? d.getDate() - 15 : d.getMonth() === 0 ? d.getDate() + 16 : 0
  return n >= 1 && n <= 30 ? n : 0
}

/** The day a lesson was written: "૩૦ ડિસેમ્બર ૨૦૨૬". */
export const writtenOn = (vachno: number) => `${dayOf(vachno % 100)} ${guDigits(yearOf(vachno) + (vachno % 100 > 16 ? 1 : 0))}`

/** Each year is a topic, newest first. */
export function brahmavidyaData(lessons: Lesson[]) {
  const data: Record<string, { name: string; count: number; quotes: Quote[] }[]> = {}
  for (const l of [...lessons].sort((a, b) => b.y - a.y || a.n - b.n)) {
    const [sub] = (data[yearName(l.y)] ??= [{ name: "ધનુર્માસ", count: 0, quotes: [] }])
    sub.quotes.push({ no: l.n, vach: `${guDigits(l.n)} · ${dayOf(l.n)} ${guDigits(l.n <= 16 ? l.y : l.y + 1)}`, vachno: BV_BASE + (l.y - FIRST) * 100 + l.n, text: l.text, ink: [l.w, l.h] })
    sub.count = sub.quotes.length
  }
  return data
}
