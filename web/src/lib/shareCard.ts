// Draws shareable quote cards on a canvas and returns them as images.
// Layout ("small portrait"): a round portrait with the book's name and the topic on top, the quote in the middle
// (big when short, smaller when long), the reference at the foot. Swamini Vato shows Gunatitanand Swami,
// the Vachanamrut shows Bhagwan Swaminarayan.
// 1080×1350 for most quotes; long quotes make the card taller (up to 1080×1920, the phone-story shape);
// quotes too long even for that are split across several cards ("ભાગ ૧ / ૨"), never cut off.
const W = 1080
const H_MIN = 1350
const H_MAX = 1920
const PAD = 84
const FACE = 174 // portrait diameter
const TOP = 78 // portrait's top edge
const TEXT_X = PAD + FACE + 40 // book name and topic sit right of the portrait
const MARK = 70 // room for the opening quote mark
const LINE = 1.75 // line height, × font size
const FOOTER = 270 // reference + title + app line
const MIN_SIZE = 36 // smallest quote type before splitting into parts
const MAX_SIZE = 72
const MAX_PARTS = 4
const SERIF = '"Noto Serif Gujarati Variable", serif'
const SANS = '"Geist Variable", "Noto Sans Gujarati Variable", sans-serif'
const DISPLAY = 'Mogra, "Noto Serif Gujarati Variable", serif'
const SAFFRON = "#f0a04b"
const GU = (n: number) => n.toLocaleString("gu-IN")

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((ok, fail) => {
    const im = new Image()
    im.onload = () => ok(im)
    im.onerror = fail
    im.src = src
  })

/** Greedy word wrap; Gujarati is space-separated, so words are the right unit. */
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = []
  let line = ""
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word
    if (ctx.measureText(next).width > width && line) (lines.push(line), (line = word))
    else line = next
  }
  if (line) lines.push(line)
  return lines
}

type Opts = {
  text: string; reference: string; title?: string; topic?: string; app: string; site: string
  book: string // the name on top, in the display font ("સ્વામીની વાતો" / "વચનામૃત")
  portrait: string // round picture beside it
  type?: "image/jpeg" | "image/png" // the clipboard only takes PNG
}

/** All cards for a quote — usually one; very long quotes give 2–4 parts. */
export async function quoteCards({ text, reference, title, topic, app, site, book, portrait, type = "image/jpeg" }: Opts): Promise<Blob[]> {
  await Promise.all([document.fonts.load(`500 60px ${SERIF}`), document.fonts.load(`500 32px ${SANS}`), document.fonts.load(`75px ${DISPLAY}`, book)])
  const face = await loadImage(portrait).catch(() => null)
  const m = document.createElement("canvas").getContext("2d")!

  // ── layout: measure first ──
  m.font = `500 39px ${SANS}`
  const topicLines = topic ? wrap(m, topic, W - TEXT_X - PAD).slice(0, 2) : []
  const block = 90 + topicLines.length * 52 // book name + topic
  const headY = TOP + Math.max(0, (FACE - block) / 2) // name/topic centred against the portrait
  const quoteTop = TOP + Math.max(FACE, block) + 40
  const room = (h: number, size: number) => Math.floor((h - FOOTER - quoteTop - MARK) / (size * LINE))
  const linesAt = (size: number) => ((m.font = `500 ${size}px ${SERIF}`), wrap(m, text, W - PAD * 2))

  let size = MAX_SIZE, H = H_MIN, lines = linesAt(size)
  while (size > MIN_SIZE && lines.length > room(H, size)) lines = linesAt((size -= 2)) // 1. shrink on the standard card
  if (lines.length > room(H, size)) H = Math.min(H_MAX, Math.ceil(quoteTop + MARK + lines.length * size * LINE + FOOTER)) // 2. grow
  const split = lines.length > room(H, size)
  const per = room(H, size) - (split ? 1 : 0) // 3. split: keep a line for "continued in part 2"
  const pages: string[][] = []
  for (let k = 0; k < lines.length && pages.length < MAX_PARTS; k += per) pages.push(lines.slice(k, k + per))
  if (pages.length * per < lines.length) pages[pages.length - 1][per - 1] += " …" // beyond MAX_PARTS: the link has the rest

  // ── draw each part ──
  return Promise.all(pages.map((page, p) => {
    const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H })
    const ctx = canvas.getContext("2d")!
    // warm glow from the top, fading to near-black
    ctx.fillStyle = "#120e0b"
    ctx.fillRect(0, 0, W, H)
    const glow = ctx.createRadialGradient(W / 2, 0, 0, W / 2, 0, Math.max(W, H) * 0.8)
    glow.addColorStop(0, "#3a2414")
    glow.addColorStop(0.55, "#1a120c")
    glow.addColorStop(1, "#120e0b")
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, W, H)

    // round portrait with a saffron ring
    const cx = PAD + FACE / 2, cy = TOP + FACE / 2, r = FACE / 2
    const disc = (radius: number, fill: string) => { ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill() }
    disc(r + 15, "rgba(232,145,58,0.2)")
    disc(r + 6, "#e8913a")
    disc(r, "#2a1a10")
    if (face) {
      ctx.save()
      ctx.beginPath()
      ctx.arc(cx, cy, r, 0, Math.PI * 2)
      ctx.clip()
      const s = Math.min(face.width, face.height) // square from the top-centre (faces sit high in the crops)
      ctx.drawImage(face, (face.width - s) / 2, 0, s, s, cx - r, cy - r, FACE, FACE)
      ctx.restore()
    }

    ctx.textBaseline = "top"
    ctx.fillStyle = SAFFRON
    ctx.font = `400 75px ${DISPLAY}`
    ctx.fillText(book, TEXT_X, headY)
    ctx.fillStyle = "#e2d3bf"
    ctx.font = `500 39px ${SANS}`
    topicLines.forEach((l, k) => ctx.fillText(l, TEXT_X, headY + 92 + k * 52))

    if (pages.length > 1) { // part badge, top-right
      const label = `ભાગ ${GU(p + 1)} / ${GU(pages.length)}`
      ctx.font = `600 30px ${SANS}`
      const lw = ctx.measureText(label).width + 40
      ctx.fillStyle = "rgba(18,14,11,0.78)"
      ctx.beginPath()
      ctx.roundRect(W - PAD - lw, 30, lw, 56, 28)
      ctx.fill()
      ctx.fillStyle = SAFFRON
      ctx.fillText(label, W - PAD - lw + 20, 43)
    }

    // the quote, centred in the space between the header and the footer
    const textH = MARK + page.length * size * LINE + (p < pages.length - 1 ? size * 1.2 : 0)
    const y = quoteTop + Math.max(0, (H - FOOTER - quoteTop - textH) / 2)
    ctx.fillStyle = "rgba(232,145,58,0.35)"
    ctx.font = `180px Georgia, serif`
    ctx.fillText("“", PAD - 8, y - 22)
    ctx.fillStyle = "#f6efe4"
    ctx.font = `500 ${size}px ${SERIF}`
    page.forEach((l, k) => ctx.fillText(l, PAD, y + MARK + k * size * LINE))
    if (p < pages.length - 1) {
      ctx.fillStyle = SAFFRON
      ctx.font = `500 ${Math.round(size * 0.85)}px ${SANS}`
      ctx.fillText(`આગળ ભાગ ${GU(p + 2)} માં →`, PAD, y + MARK + page.length * size * LINE + size * 0.2)
    }

    // foot: reference, the Vachanamrut's name, the app
    ctx.fillStyle = SAFFRON
    ctx.font = `600 40px ${SANS}`
    ctx.fillText(`— ${reference}`, PAD, H - (title ? 210 : 165))
    if (title) {
      ctx.fillStyle = "#cdbba6"
      ctx.font = `400 34px ${SANS}`
      ctx.fillText(wrap(ctx, title, W - PAD * 2)[0], PAD, H - 155)
    }
    ctx.fillStyle = "rgba(246,239,228,0.5)"
    ctx.font = `500 27px ${SANS}`
    ctx.fillText(`${app} · ${site}`, PAD, H - 92)

    return new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("canvas"))), type, 0.9))
  }))
}

/** First card only (for the clipboard, which holds one image). */
export const quoteCard = async (o: Opts) => (await quoteCards(o))[0]
