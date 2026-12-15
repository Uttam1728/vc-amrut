// Swamini Vato in the app's data shape. No imports: the app and the reminder sender (push-worker/) both use it,
// so the 9:05 reminder's vat is always the first of the app's Today.
//
// A category is a topic, its prakarans are the subtopics, a vat is a quote ("vach" = "૧/૭", vachno = 11007).
// Vato with no category on the source (all of prakaran 7, and some others) are filed under SV_OTHER.

export const SV_BASE = 10000 // vachno = 10000 + prakaran × 1000 + vat number, so it never meets a Vachanamrut's
export const SV_OTHER = "અન્ય વાતો"
export const guDigits = (n: number | string) => String(n).replace(/[0-9]/g, (d) => "૦૧૨૩૪૫૬૭૮૯"[+d])

export type Vat = { p: number; no: number; text: string; cats: string[]; audio?: string }
type Quote = { no: number; vach: string; vachno: number; text: string }
type Sub = { name: string; count: number | null; quotes?: Quote[] }

/** The topics, and each prakaran's last vat number. */
export function vatoData(vato: Vat[]) {
  const data: Record<string, Sub[]> = {}
  const size = new Map<number, number>()
  for (const v of vato) {
    size.set(v.p, Math.max(size.get(v.p) ?? 0, v.no))
    const quote: Quote = { no: v.no, vach: `${guDigits(v.p)}/${guDigits(v.no)}`, vachno: SV_BASE + v.p * 1000 + v.no, text: v.text }
    const sub = `પ્રકરણ ${guDigits(v.p)}`
    for (const topic of v.cats.length ? v.cats : [SV_OTHER]) {
      const subs = (data[topic] ??= [])
      let s = subs.find((x) => x.name === sub)
      if (!s) subs.push((s = { name: sub, count: 0, quotes: [] }))
      s.quotes!.push(quote)
      s.count = s.quotes!.length
    }
  }
  return { data, size }
}
