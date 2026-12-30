import type { Item } from "./store"
import { isBV, isSD, isSV, refName, titles, vachName } from "./data"
import { yogiPortrait } from "./portraitShare"
import { guDigits } from "./vato"

const width = 1080
const margin = 60
const bodyWidth = width - 2 * margin
const maxLines = 15
const serif = '"Noto Serif Gujarati Variable", serif'
const sans = '"Noto Sans Gujarati Variable", sans-serif'
const bodyFont = (size: number) => `550 ${size}px ${serif}`
const title = `700 77px ${serif}`
// Each book's own colours: highlighted words and frame, then the glow behind the photo from centre to edge.
const LOOK = {
  vach: { gold: "#ffbd6c", line: "#ecb56a65", glow: ["#573320", "#1c120e"] },
  yg: { gold: "#ffbd6c", line: "#ecb56a65", glow: [] },
  sv: { gold: "#ecc98a", line: "#ecc98a65", glow: ["#86612f", "#4e3719", "#2a1d0f", "#1a130c"] },
  bv: { gold: "#97d8d3", line: "#97d8d365", glow: ["#2f8481", "#174f4d", "#0e2d2c", "#0b1a1a"] },
  sd: { gold: "#edb79f", line: "#edb79f65", glow: ["#7a4635", "#4a2a1f", "#2a1812", "#1a110e"] },
}

export async function shareMeasure() {
  await Promise.all(
    [bodyFont(60), bodyFont(67.5), title, `500 47px ${sans}`, `600 43px ${sans}`].map((font) => document.fonts.load(font, "સ્વામીની વાતો ૧")),
  )
  return document.createElement("canvas").getContext("2d")!
}

function wrap(ctx: CanvasRenderingContext2D, text: string, limit: number) {
  const lines: string[] = []
  let line = ""
  for (const word of text.trim().split(/\s+/)) {
    const next = line ? line + " " + word : word
    if (line && ctx.measureText(next).width > limit) {
      lines.push(line)
      line = word
    } else line = next
  }
  if (line) lines.push(line)
  return lines
}

/** Brahmavidya: the handwriting above the typed words, as large as fits. */
const inkSize = ([w, h]: [number, number]) => { const z = Math.min(bodyWidth / w, 460 / h, 1.4); return [w * z, h * z] }

export function shareLayout(ctx: CanvasRenderingContext2D, { quote }: Item) {
  const text = quote.text
  ctx.font = `400 40px ${sans}`
  const caption = wrap(ctx, titles[quote.vachno] ?? "", bodyWidth)
  const size = quote.vachno < 0 ? 67.5 : 60
  const body = bodyFont(size)
  const lineHeight = size * 1.55
  ctx.font = body
  // Wrap once before pagination. Give the extra lines to the first parts.
  // Brahmavidya: whose words they are ("– પ્રમુખસ્વામી મહારાજ") stays on its own line.
  const wrapped = (quote.ink ? text.split("\n") : [text]).flatMap((t) => wrap(ctx, t, bodyWidth))
  const count = Math.max(1, Math.ceil(wrapped.length / maxLines))
  const base = Math.floor(wrapped.length / count)
  const extra = wrapped.length % count
  // Satsang Diksha: the Sanskrit verse sits above the meaning on the first part, sized so every line stays whole.
  const verse = quote.shlok?.split("\n") ?? []
  ctx.font = bodyFont(46)
  const verseSize = verse.length ? Math.min(46, Math.floor((46 * bodyWidth) / Math.max(...verse.map((l) => ctx.measureText(l).width)))) : 0
  return Array.from({ length: count }, (_, i) => {
    const start = i * base + Math.min(i, extra)
    const lines = wrapped.slice(start, start + base + Number(i < extra))
    const shlok = i ? [] : verse
    const ink = !i && quote.ink ? inkSize(quote.ink) : null
    const textY = 713 + (ink ? ink[1] + 90 : 0) + (shlok.length ? shlok.length * verseSize * 1.6 + 70 : 0) // the meaning starts below the verse
    const referenceY = textY + (lines.length - 1) * lineHeight + 105
    const brandY = referenceY + caption.length * 54 + 84
    return { ink, lines, body, lineHeight, shlok, verseSize, textY, referenceY, brandY, caption, height: Math.ceil(brandY + 70) }
  })
}

export function shareTopic(ctx: CanvasRenderingContext2D, topic: string) {
  for (const size of [47, 42, 37, 32]) {
    ctx.font = `500 ${size}px ${sans}`
    const labels = wrap(ctx, topic, 454)
    if (labels.length <= 2) return { labels, size }
  }
  // Accommodate future long titles without overlapping the quote.
  ctx.font = `500 32px ${sans}`
  const lines = wrap(ctx, topic, 454)
  return { labels: [lines[0], lines.slice(1).join(" ")], size: 32 }
}

/** Brahmavidya: the whole scene, so the pen and the letter he is writing show.
 *  It fills the frame's top right corner and fades to the left and below. */
function writingScene(photo: HTMLImageElement) {
  const canvas = Object.assign(document.createElement("canvas"), { width: 690, height: 647 })
  const c = canvas.getContext("2d")!
  c.drawImage(photo, 0, 0, 690, 647)
  c.globalCompositeOperation = "destination-in"
  for (const [x0, y0, x1, y1] of [[0, 0, 210, 0], [0, 647, 0, 600]]) {
    const g = c.createLinearGradient(x0, y0, x1, y1)
    g.addColorStop(0, "transparent")
    g.addColorStop(1, "#000")
    c.fillStyle = g
    c.fillRect(0, 0, 690, 647)
  }
  return canvas
}

function makePortrait(photo: HTMLImageElement, sv: boolean, sd: boolean) {
  const canvas = Object.assign(document.createElement("canvas"), { width: 551, height: 529 })
  const c = canvas.getContext("2d")!
  if (sd) c.drawImage(photo, 560, 0, 640, 615, 0, 0, 551, 529) // head and shoulders of the wide photo
  else if (!sv) c.drawImage(photo, 0, 0, 551, 529)
  else c.drawImage(photo, -248, 0, 1052, (1052 * photo.height) / photo.width)
  c.globalCompositeOperation = "destination-in"
  const bottom = c.createLinearGradient(0, sv || sd ? 296 : 350, 0, 525)
  bottom.addColorStop(0, "#000")
  bottom.addColorStop(1, "transparent")
  const sides = c.createLinearGradient(0, 0, 551, 0)
  sides.addColorStop(0, "transparent")
  sides.addColorStop(0.19, "#000")
  sides.addColorStop(0.85, "#000")
  sides.addColorStop(1, "transparent")
  const top = c.createLinearGradient(0, 0, 0, 120) // the wide photo has a light backdrop: no hard top edge
  top.addColorStop(0, "transparent")
  top.addColorStop(1, "#000")
  for (const mask of sd ? [bottom, sides, top] : sv ? [bottom, sides] : [bottom]) {
    c.fillStyle = mask
    c.fillRect(0, 0, 551, 529)
  }
  return canvas
}

export async function quoteCards(item: Item, type: "image/jpeg" | "image/png" = "image/jpeg", firstOnly = false) {
  const q = item.quote
  const yg = q.vachno < 0,
    sv = isSV(q.vachno),
    bv = isBV(q.vachno),
    sd = isSD(q.vachno) || bv // laid out alike: photo right, words left
  const look = LOOK[yg ? "yg" : bv ? "bv" : sd ? "sd" : sv ? "sv" : "vach"], gold = look.gold
  const photo = new Image()
  photo.src = yg ? "/yogi-cover.webp" : bv ? "/img/mahant-writing.webp" : sd ? "/img/mahant-swami.webp" : sv ? "/img/gunatitanand-cut.webp" : "/img/maharaj-cut.webp"
  const [measure] = await Promise.all([shareMeasure(), photo.decode()])
  const pages = shareLayout(measure, item)
  const portrait = yg ? yogiPortrait(photo) : bv ? writingScene(photo) : makePortrait(photo, sv, sd)
  const reference = yg
    ? q.vach === "4-0"
      ? "પ્રમુખસ્વામી મહારાજ"
      : "બ્રહ્મસ્વરૂપ યોગીજી મહારાજ"
    : bv
      ? `પાઠ ${q.vach}`
    : sd
      ? `શ્લોક ${q.vach}`
      : sv
        ? q.vach
        : vachName(q.vach)
  const hand = q.ink && bv ? Object.assign(new Image(), { src: `/brahmavidya/${q.vachno}.webp` }) : null
  await hand?.decode()
  const files: Blob[] = []
  // Reuse one full-size canvas, even for the longest quotes.
  const canvas = Object.assign(document.createElement("canvas"), { width })
  const c = canvas.getContext("2d")!
  for (const [i, { height, ink, lines, body, lineHeight, shlok, verseSize, textY, referenceY, brandY, caption }] of pages.entries()) {
    canvas.height = height
    if (yg) {
      c.fillStyle = "#06283a"
      c.fillRect(0, 0, width, height)
      c.drawImage(portrait, 421, 0)
    } else {
      const glow = c.createRadialGradient(281, 248, 0, 281, 248, 780)
      const stops = sv || sd ? [0, 0.41, 0.73, 1] : [0, 1]
      stops.forEach((at, k) => glow.addColorStop(at, look.glow[k]))
      c.fillStyle = glow
      c.fillRect(0, 0, width, height)
      c.save()
      if (bv) (c.beginPath(), c.roundRect(30, 30, width - 60, height - 60, 28), c.clip())
      c.drawImage(portrait, bv ? 360 : sd ? 497 : sv ? 32 : 43, bv ? 30 : sv || sd ? 76 : 65) // Satsang Diksha: photo right, he faces the words
      c.restore()
    }
    c.strokeStyle = look.line
    c.lineWidth = 2
    c.beginPath()
    c.roundRect(30, 30, width - 60, height - 60, 28)
    c.stroke()
    const left = yg || sd
    c.textAlign = left ? "left" : "right"
    c.fillStyle = gold
    c.font = sv || sd ? title : `700 90px ${serif}`
    if (bv) ["બ્રહ્મવિદ્યાનો", "પાઠ"].forEach((s, k) => c.fillText(s, 86, 190 + k * 100, 400)) // two lines: clear of the photo
    else c.fillText(yg ? "યોગી ગીતા" : sd ? "સત્સંગ દીક્ષા" : sv ? "સ્વામીની વાતો" : "વચનામૃત", left ? 86 : 1004, yg ? 221 : sv || sd ? 260 : 242, 488)
    c.fillStyle = "#fff1da"
    if (yg) {
      c.font = `500 46px ${sans}`
      c.fillText(
        refName(q)
          .replace(/^યોગી ગીતા · /, "")
          .replace(/ ([૦-૯]+)$/, " · $1"),
        86,
        305,
        410,
      )
    } else if (sv || sd) {
      const { labels, size } = shareTopic(c, item.topic)
      labels.forEach((s, k) => c.fillText(s, left ? 86 : 1004, (bv ? 365 : 348) + k * size * 1.32, 454))
    } else {
      c.font = `600 51px ${sans}`
      c.fillText(item.topic, 1004, 320, 454)
      c.fillStyle = "#f1d6bc"
      const { labels, size } = shareTopic(c, item.sub)
      c.font = `400 ${Math.min(42, size)}px ${sans}`
      labels.forEach((s, k) => c.fillText(s, 1004, 385 + k * 55, 454))
    }
    c.font = "bold 194px Georgia, serif"
    c.fillStyle = gold
    if (!bv) c.fillText("“", left ? 82 : 1004, yg ? 594 : sv || sd ? 590 : 620)
    c.textAlign = "left"
    c.fillStyle = "#fff4e5"
    if (shlok.length) {
      c.fillStyle = gold
      c.font = bodyFont(verseSize)
      shlok.forEach((s, k) => c.fillText(s, margin, 713 + k * verseSize * 1.6, bodyWidth))
      c.beginPath()
      c.moveTo(margin, textY - 82)
      c.lineTo(width - margin, textY - 82)
      c.stroke()
      c.fillStyle = "#fff4e5"
    }
    if (hand && ink) {
      // The handwriting in the book's one ink (the same teal as in the app), on its own small canvas.
      const pen = Object.assign(document.createElement("canvas"), { width: Math.ceil(ink[0]), height: Math.ceil(ink[1]) }), p = pen.getContext("2d")!
      p.drawImage(hand, 0, 0, pen.width, pen.height)
      p.globalCompositeOperation = "source-in"
      p.fillStyle = gold
      p.fillRect(0, 0, pen.width, pen.height)
      c.drawImage(pen, (width - pen.width) / 2, 715)
    }
    c.font = body
    // maxWidth fits an exceptional unbroken word without splitting Gujarati clusters.
    lines.forEach((s, k) => c.fillText(s, margin, textY + k * lineHeight, bodyWidth))
    c.fillStyle = gold
    c.font = `600 46px ${sans}`
    c.fillText(reference, margin, referenceY, pages.length > 1 ? 610 : bodyWidth)
    c.fillStyle = "#ffe8c6"
    c.font = `500 43px ${sans}`
    c.textAlign = "right"
    if (pages.length > 1) c.fillText(`ભાગ ${guDigits(i + 1)} / ${guDigits(pages.length)}`, width - margin, referenceY, 280)
    else if ((sv || sd) && !bv) c.fillText(sd ? "મહંત સ્વામી મહારાજ" : "ગુણાતીતાનંદ સ્વામી", width - margin, referenceY, 450)
    c.textAlign = "left"
    c.font = `400 40px ${sans}`
    caption.forEach((s, k) => c.fillText(s, margin, referenceY + 58 + k * 54, bodyWidth))
    c.beginPath()
    c.moveTo(margin, brandY - 12)
    c.lineTo(456, brandY - 12)
    c.moveTo(624, brandY - 12)
    c.lineTo(width - margin, brandY - 12)
    c.stroke()
    c.textAlign = "center"
    c.fillStyle = yg ? "#d5c9b7" : "#d9b894"
    c.font = `500 37px ${sans}`
    c.fillText("અમૃત બિંદુ", 540, brandY, 146)
    files.push(
      await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Image export failed"))), type, 0.92),
      ),
    )
    if (firstOnly) break
  }
  canvas.width = portrait.width = 0
  return { files, count: pages.length }
}
