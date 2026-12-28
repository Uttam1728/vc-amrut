// Satsang Diksha in the app's data shape. No imports from the app: the reminder sender (push-worker/) uses it too.
//
// A card is one Gujarati meaning with its Sanskrit shlok (in Gujarati script); 33 cards hold 2–4 shloks that share a
// meaning ("૪–૫"). vachno = 30000 + the first shlok's number, clear of Swamini Vato's (up to 25999).
import { guDigits } from "./vato.ts"

export const SD_BASE = 30000
export const SD_TOTAL = 315
export type Card = { from: number; to: number; shlok: string[]; text: string; topics: string[] }
type Quote = { no: number; vach: string; vachno: number; text: string; shlok: string }

/** The Topics tab: groups and their topics, in reading order (data/diksha-topics.json has the same list; diksha.check.ts compares). */
export const SD_GROUPS: [string, string[]][] = [
  ["આજ્ઞા", ["સદાચાર", "નિત્ય પૂજા, આરતી, થાળ", "નિત્ય નિયમ અને સભા", "સંગ શુદ્ધિ", "સત્યનો સંગ", "ગુરુનો પ્રસંગ", "પરિવાર", "સામાજિક વ્યવહાર", "આહાર શુદ્ધિ, વ્યસન, ચોરી", "વ્યસન ત્યાગ", "શુદ્ધિ", "અહિંસા", "સેવા", "દિવ્યભાવ", "આશરો", "શાસ્ત્ર વાંચન", "વ્રત, ચાતુર્માસ અને ઉત્સવ", "તીર્થ અને અન્ય દેવો", "વિધિ, ગ્રહણ અને પ્રાયશ્ચિત્ત", "આપત્તિકાળ", "ત્યાગાશ્રમ"]],
  ["સમજણ", ["ભગવાનનું બળ અને કર્તાપણું", "સમાનતા", "મુક્તિ", "પ્રાપ્તિ", "સત્સંગ", "કુસંગ", "વૈરાગ્ય", "મંદિરો", "મૂર્તિ પ્રતિષ્ઠા", "ગ્રંથનો પરિચય અને મહિમા"]],
  ["ઉપાસના", ["સિદ્ધાંત", "સ્વરૂપનિષ્ઠા", "સિદ્ધાંત અને ગુરુભક્તિ"]],
  ["સાધના", ["જીવનનું લક્ષ્ય", "ભક્તિ અને અંતર્દૃષ્ટિ"]],
  ["મંત્ર", ["આશ્રયદીક્ષા મંત્ર", "પૂજા મંત્ર"]],
  ["આશીર્વાદ", ["આશીર્વાદ"]],
]

export const cardNo = (c: { from: number; to: number }) => guDigits(c.from) + (c.to > c.from ? `–${guDigits(c.to)}` : "")

export function dikshaData(cards: Card[]) {
  const data: Record<string, { name: string; count: number; quotes: Quote[] }[]> = {}
  for (const c of cards) {
    const quote: Quote = { no: c.from, vach: cardNo(c), vachno: SD_BASE + c.from, text: c.text, shlok: c.shlok.join("\n") }
    for (const topic of c.topics) {
      const [sub] = (data[topic] ??= [{ name: SD_GROUPS.find(([, ts]) => ts.includes(topic))?.[0] ?? topic, count: 0, quotes: [] }])
      sub.quotes.push(quote)
      sub.count = sub.quotes.length
    }
  }
  return data
}
