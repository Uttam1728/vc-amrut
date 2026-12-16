// Draws shareable quote cards on a canvas and returns them as images.
// Which design (chosen by the user, Dec 2026):
//   short quote + a cut-out figure → dark: "Golden light" (rays and a halo behind the figure, quote on a cream card)
//                                    light: "Bright and clean" (cream page, sunburst, figure large on the right)
//   anything else → "small portrait": a round portrait with the book's name and topic on top, the quote below,
//                   dark or light to match the app's theme.
// Small portrait is 1080×1350 for most quotes; long quotes make it taller (up to 1080×1920, the phone-story shape);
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
const SHORT_SIZE = 63 // quote size in the two short designs
const SHORT_LINES = 6 // a quote is "short" if it fits in this many lines of Bright and clean's text column
const SHORT_COL = 570 // that column's width
const SERIF = '"Noto Serif Gujarati Variable", serif'
const SANS = '"Geist Variable", "Noto Sans Gujarati Variable", sans-serif'
const DISPLAY = 'Mogra, "Noto Serif Gujarati Variable", serif'
const GU = (n: number) => n.toLocaleString("gu-IN")

// small-portrait colours per theme
const PALETTE = {
  dark: { bg: ["#3a2414", "#1a120c", "#120e0b"], accent: "#f0a04b", text: "#f6efe4", topic: "#e2d3bf", ttl: "#cdbba6", app: "rgba(246,239,228,0.5)", mark: "rgba(232,145,58,0.35)", badge: "rgba(18,14,11,0.78)", face: "#2a1a10" },
  light: { bg: ["#fffaf0", "#fbeccd"], accent: "#c4661a", text: "#2e1c10", topic: "#6b4a30", ttl: "#7a5a40", app: "rgba(122,90,64,0.8)", mark: "rgba(232,145,58,0.45)", badge: "rgba(255,250,240,0.85)", face: "#f3dfbf" },
}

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
  portrait: string // round picture for the small-portrait design
  figure?: string // cut-out (transparent) picture; without one, short quotes use the small portrait too
  theme?: "dark" | "light"
  type?: "image/jpeg" | "image/png" // the clipboard only takes PNG
}

const toBlob = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("canvas"))), type, 0.9))

/** All cards for a quote — usually one; very long quotes give 2–4 parts. */
export async function quoteCards(o: Opts): Promise<Blob[]> {
  const { book, figure, theme = "dark", type = "image/jpeg" } = o
  await Promise.all([document.fonts.load(`500 60px ${SERIF}`), document.fonts.load(`500 32px ${SANS}`), document.fonts.load(`75px ${DISPLAY}`, book)])
  if (figure) {
    const m = document.createElement("canvas").getContext("2d")!
    m.font = `500 ${SHORT_SIZE}px ${SERIF}`
    const fig = wrap(m, o.text, SHORT_COL).length <= SHORT_LINES ? await loadImage(figure).catch(() => null) : null
    if (fig) return [await toBlob(theme === "dark" ? goldenLight(o, fig) : brightClean(o, fig), type)]
  }
  return smallPortrait(o, PALETTE[theme], type)
}

/** First card only (for the clipboard, which holds one image). */
export const quoteCard = async (o: Opts) => (await quoteCards(o))[0]

const topicOnly = (topic?: string) => topic?.split(" › ")[0] ?? ""

function canvasOf(h: number) {
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: h })
  const ctx = canvas.getContext("2d")!
  ctx.textBaseline = "top"
  return { canvas, ctx }
}

/** Light rays: thin wedges around (x, y), fading out from the centre. */
function rays(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, on: number, every: number) {
  const fade = ctx.createRadialGradient(x, y, 0, x, y, r)
  fade.addColorStop(0, color)
  fade.addColorStop(0.3, color)
  fade.addColorStop(1, "rgba(0,0,0,0)")
  ctx.fillStyle = fade
  for (let a = 0; a < 360; a += every) {
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.arc(x, y, r, (a * Math.PI) / 180, ((a + on) * Math.PI) / 180)
    ctx.fill()
  }
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, stops: [number, string][]) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  for (const [at, c] of stops) g.addColorStop(at, c)
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}

/** Gold line · diamond · line, centred on x (or only line on the right when `left`). */
function ornament(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, left = false) {
  const line = (from: number, to: number) => {
    const g = ctx.createLinearGradient(from, 0, to, 0)
    g.addColorStop(0, "rgba(217,164,65,0)")
    g.addColorStop(1, color)
    ctx.fillStyle = g
    ctx.fillRect(Math.min(from, to), y - 1.5, Math.abs(to - from), 3)
  }
  if (!left) line(x - 165, x - 27)
  line(x + 165, x + 27)
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(Math.PI / 4)
  ctx.fillStyle = color
  ctx.shadowColor = "#f0c060"
  ctx.shadowBlur = 18
  ctx.fillRect(-10.5, -10.5, 21, 21)
  ctx.restore()
}

/** Dark mode, short quote: rays and a halo behind a big figure; the quote on a cream card. */
function goldenLight(o: Opts, fig: HTMLImageElement) {
  const m = canvasOf(1).ctx
  const PX = 60, IN = 54, w = W - PX * 2 - IN * 2
  m.font = `500 ${SHORT_SIZE}px ${SERIF}`
  const lines = wrap(m, o.text, w)
  const panelTop = 225
  const panelH = 48 + 60 + lines.length * SHORT_SIZE * LINE + 30 + 50 + (o.title ? 44 : 0) + 42
  const FIG_H = 690
  const H = Math.max(1620, panelTop + panelH + FIG_H - 60)
  const { canvas, ctx } = canvasOf(H)

  const bg = ctx.createRadialGradient(W / 2, H, 0, W / 2, H, H * 0.95)
  bg.addColorStop(0, "#c86f22")
  bg.addColorStop(0.45, "#7a3a14")
  bg.addColorStop(1, "#2a140a")
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)
  rays(ctx, W / 2, H - 570, 930, "rgba(255,210,122,0.1)", 6, 14)
  glow(ctx, W / 2, H - 645, 285, [[0, "#fff3c4"], [0.35, "rgba(255,207,107,0.53)"], [0.7, "rgba(255,207,107,0)"]])
  const fw = (fig.width / fig.height) * FIG_H
  ctx.save()
  ctx.shadowColor = "rgba(0,0,0,0.5)"
  ctx.shadowBlur = 72
  ctx.shadowOffsetY = 24
  ctx.drawImage(fig, (W - fw) / 2, H - FIG_H, fw, FIG_H)
  ctx.restore()

  ctx.textAlign = "center"
  ctx.fillStyle = "#ffd27a"
  ctx.font = `400 90px ${DISPLAY}`
  ctx.save()
  ctx.shadowColor = "rgba(0,0,0,0.6)"
  ctx.shadowBlur = 42
  ctx.fillText(o.book, W / 2, 60)
  ctx.restore()
  ornament(ctx, W / 2, 190, "#d9a441")

  ctx.save()
  ctx.shadowColor = "rgba(0,0,0,0.45)"
  ctx.shadowBlur = 90
  ctx.shadowOffsetY = 30
  const panel = ctx.createLinearGradient(0, panelTop, 0, panelTop + panelH)
  panel.addColorStop(0, "#fff8e8")
  panel.addColorStop(1, "#f6e6c4")
  ctx.fillStyle = panel
  ctx.beginPath()
  ctx.roundRect(PX, panelTop, W - PX * 2, panelH, 42)
  ctx.fill()
  ctx.restore()
  ctx.strokeStyle = "#e9c98a"
  ctx.lineWidth = 3
  ctx.stroke()

  let y = panelTop + 48
  ctx.fillStyle = "#a0561c"
  ctx.font = `600 36px ${SANS}`
  ctx.fillText(topicOnly(o.topic), W / 2, y)
  y += 60
  ctx.fillStyle = "#3b2416"
  ctx.font = `500 ${SHORT_SIZE}px ${SERIF}`
  lines.forEach((l, k) => ctx.fillText(l, W / 2, y + k * SHORT_SIZE * LINE))
  y += lines.length * SHORT_SIZE * LINE + 30
  ctx.fillStyle = "#a0561c"
  ctx.font = `700 38px ${SANS}`
  ctx.fillText(o.reference, W / 2, y)
  if (o.title) {
    ctx.fillStyle = "#7a5a40"
    ctx.font = `400 33px ${SANS}`
    ctx.fillText(o.title, W / 2, y + 50)
  }
  ctx.fillStyle = "rgba(255,233,196,0.75)"
  ctx.font = `500 27px ${SANS}`
  ctx.fillText(`${o.app} · ${o.site}`, W / 2, H - 57)
  return canvas
}

/** Light mode, short quote: cream page, a saffron sunburst, the figure large on the right. */
function brightClean(o: Opts, fig: HTMLImageElement) {
  const H = H_MIN, X = 72
  const { canvas, ctx } = canvasOf(H)
  const bg = ctx.createLinearGradient(0, 0, W * 0.6, H)
  bg.addColorStop(0, "#fffaf0")
  bg.addColorStop(1, "#fbeccd")
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)
  glow(ctx, 810, 750, 630, [[0, "#ffd89a"], [0.3, "rgba(247,196,122,0.4)"], [0.62, "rgba(247,196,122,0)"]])
  rays(ctx, 810, 750, 880, "rgba(240,160,75,0.1)", 5, 12)

  // figure: bottom-right, fading into the page at its foot
  const FIG_H = 750, fw = (fig.width / fig.height) * FIG_H
  const f = Object.assign(document.createElement("canvas"), { width: Math.ceil(fw), height: FIG_H })
  const fx = f.getContext("2d")!
  fx.drawImage(fig, 0, 0, fw, FIG_H)
  const fade = fx.createLinearGradient(0, FIG_H, 0, 0)
  fade.addColorStop(0, "rgba(0,0,0,0)")
  fade.addColorStop(0.18, "#000")
  fx.globalCompositeOperation = "destination-in"
  fx.fillStyle = fade
  fx.fillRect(0, 0, f.width, FIG_H)
  ctx.drawImage(f, W + 240 - fw, H - FIG_H)

  const band = ctx.createLinearGradient(0, 0, W, 0)
  band.addColorStop(0, "#e8913a")
  band.addColorStop(0.5, "#f6c46a")
  band.addColorStop(1, "#e8913a")
  ctx.fillStyle = band
  ctx.fillRect(0, 0, W, 15)

  ctx.fillStyle = "#c4661a"
  ctx.font = `400 84px ${DISPLAY}`
  ctx.fillText(o.book, X, 66)
  ctx.fillStyle = "#8a5a30"
  ctx.font = `600 37px ${SANS}`
  const topic = wrap(ctx, topicOnly(o.topic), W * 0.6 - X).slice(0, 2)
  topic.forEach((l, k) => ctx.fillText(l, X, 168 + k * 48))
  const ornY = 168 + topic.length * 48 + 30
  ornament(ctx, X + 10, ornY, "#d9a441", true)

  ctx.font = `500 ${SHORT_SIZE}px ${SERIF}`
  const lines = wrap(ctx, o.text, SHORT_COL)
  const footTop = H - (o.title ? 216 : 170)
  const top = ornY + 40, textH = lines.length * SHORT_SIZE * LINE
  const y = top + Math.max(0, (footTop - top - textH) / 2)
  ctx.fillStyle = "#2e1c10"
  lines.forEach((l, k) => ctx.fillText(l, X, y + k * SHORT_SIZE * LINE))

  ctx.fillStyle = "#c4661a"
  ctx.font = `700 39px ${SANS}`
  ctx.fillText(`— ${o.reference}`, X, footTop)
  if (o.title) {
    ctx.fillStyle = "#7a5a40"
    ctx.font = `400 33px ${SANS}`
    ctx.fillText(o.title, X, footTop + 50)
  }
  ctx.fillStyle = "rgba(122,90,64,0.85)"
  ctx.font = `500 27px ${SANS}`
  ctx.fillText(`${o.app} · ${o.site}`, X, H - 66)
  return canvas
}

/** Small portrait, dark or light; grows taller or splits into parts for long quotes. */
async function smallPortrait({ text, reference, title, topic, app, site, book, portrait }: Opts, c: (typeof PALETTE)["dark"], type: string) {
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
    const { canvas, ctx } = canvasOf(H)
    if (c.bg.length === 3) { // dark: warm glow from the top, fading to near-black
      ctx.fillStyle = c.bg[2]
      ctx.fillRect(0, 0, W, H)
      const g = ctx.createRadialGradient(W / 2, 0, 0, W / 2, 0, Math.max(W, H) * 0.8)
      g.addColorStop(0, c.bg[0])
      g.addColorStop(0.55, c.bg[1])
      g.addColorStop(1, c.bg[2])
      ctx.fillStyle = g
    } else { // light: cream page
      const g = ctx.createLinearGradient(0, 0, W * 0.6, H)
      g.addColorStop(0, c.bg[0])
      g.addColorStop(1, c.bg[1])
      ctx.fillStyle = g
    }
    ctx.fillRect(0, 0, W, H)

    // round portrait with a saffron ring
    const cx = PAD + FACE / 2, cy = TOP + FACE / 2, r = FACE / 2
    const disc = (radius: number, fill: string) => { ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill() }
    disc(r + 15, "rgba(232,145,58,0.2)")
    disc(r + 6, "#e8913a")
    disc(r, c.face)
    if (face) {
      ctx.save()
      ctx.beginPath()
      ctx.arc(cx, cy, r, 0, Math.PI * 2)
      ctx.clip()
      const s = Math.min(face.width, face.height) // square from the top-centre (faces sit high in the crops)
      ctx.drawImage(face, (face.width - s) / 2, 0, s, s, cx - r, cy - r, FACE, FACE)
      ctx.restore()
    }

    ctx.fillStyle = c.accent
    ctx.font = `400 75px ${DISPLAY}`
    ctx.fillText(book, TEXT_X, headY)
    ctx.fillStyle = c.topic
    ctx.font = `500 39px ${SANS}`
    topicLines.forEach((l, k) => ctx.fillText(l, TEXT_X, headY + 92 + k * 52))

    if (pages.length > 1) { // part badge, top-right
      const label = `ભાગ ${GU(p + 1)} / ${GU(pages.length)}`
      ctx.font = `600 30px ${SANS}`
      const lw = ctx.measureText(label).width + 40
      ctx.fillStyle = c.badge
      ctx.beginPath()
      ctx.roundRect(W - PAD - lw, 30, lw, 56, 28)
      ctx.fill()
      ctx.fillStyle = c.accent
      ctx.fillText(label, W - PAD - lw + 20, 43)
    }

    // the quote, centred in the space between the header and the footer
    const textH = MARK + page.length * size * LINE + (p < pages.length - 1 ? size * 1.2 : 0)
    const y = quoteTop + Math.max(0, (H - FOOTER - quoteTop - textH) / 2)
    ctx.fillStyle = c.mark
    ctx.font = `180px Georgia, serif`
    ctx.fillText("“", PAD - 8, y - 22)
    ctx.fillStyle = c.text
    ctx.font = `500 ${size}px ${SERIF}`
    page.forEach((l, k) => ctx.fillText(l, PAD, y + MARK + k * size * LINE))
    if (p < pages.length - 1) {
      ctx.fillStyle = c.accent
      ctx.font = `500 ${Math.round(size * 0.85)}px ${SANS}`
      ctx.fillText(`આગળ ભાગ ${GU(p + 2)} માં →`, PAD, y + MARK + page.length * size * LINE + size * 0.2)
    }

    // foot: reference, the Vachanamrut's name, the app
    ctx.fillStyle = c.accent
    ctx.font = `600 40px ${SANS}`
    ctx.fillText(`— ${reference}`, PAD, H - (title ? 210 : 165))
    if (title) {
      ctx.fillStyle = c.ttl
      ctx.font = `400 34px ${SANS}`
      ctx.fillText(wrap(ctx, title, W - PAD * 2)[0], PAD, H - 155)
    }
    ctx.fillStyle = c.app
    ctx.font = `500 27px ${SANS}`
    ctx.fillText(`${app} · ${site}`, PAD, H - 92)

    return toBlob(canvas, type)
  }))
}
