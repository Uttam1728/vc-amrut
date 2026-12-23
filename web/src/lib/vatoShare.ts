import { guDigits } from "./vato"

const width = 1080
const bodyWidth = 907
const lineHeight = 104.625
const serif = '"Noto Serif Gujarati Variable", serif'
const sans = '"Noto Sans Gujarati Variable", sans-serif'
const body = `550 67.5px ${serif}`
const title = `700 77px ${serif}`
const gold = "#ffbd6c"

export async function vatoMeasure() {
  await Promise.all(
    [body, title, `500 47px ${sans}`, `600 43px ${sans}`].map((font) => document.fonts.load(font, "સ્વામીની વાતો ૧")),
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

export function vatoLayout(ctx: CanvasRenderingContext2D, text: string) {
  ctx.font = body
  const words = text.trim().split(/\s+/)
  const pages = []
  let page: string[] = []
  let line = ""
  for (const word of words) {
    const next = line ? line + " " + word : word
    if (!line || ctx.measureText(next).width <= bodyWidth) {
      line = next
      continue
    }
    if (page.length < 9) {
      page.push(line)
      line = word
      continue
    }
    // Fill the tenth line, moving any words after its last punctuation to the next page.
    const cut = /[.!?।…,:;]["”’']?$/u.test(line) ? null : line.match(/^(.+[.!?।…,:;]["”’']?)\s+(.+)$/u)
    page.push(cut ? cut[1] : line)
    pages.push({ lines: page, height: 1920 })
    page = []
    line = word
    if (cut) {
      const carry = cut[2] + " " + word
      if (ctx.measureText(carry).width <= bodyWidth) line = carry
      else page.push(cut[2])
    }
  }
  if (line) page.push(line)
  // Single images use standard ratios. Continuations end just below their footer.
  const height = pages.length
    ? Math.min(1920, Math.ceil(878 + page.length * lineHeight))
    : page.length <= 4
      ? 1350
      : page.length <= 7
        ? 1620
        : 1920
  pages.push({ lines: page, height })
  return pages
}

export function vatoTopic(ctx: CanvasRenderingContext2D, topic: string) {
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

function makePortrait(photo: HTMLImageElement) {
  const canvas = Object.assign(document.createElement("canvas"), { width: 551, height: 529 })
  const c = canvas.getContext("2d")!
  c.drawImage(photo, -248, 0, 1052, (1052 * photo.height) / photo.width)
  c.globalCompositeOperation = "destination-in"
  const bottom = c.createLinearGradient(0, 296, 0, 525)
  bottom.addColorStop(0, "#000")
  bottom.addColorStop(1, "transparent")
  const sides = c.createLinearGradient(0, 0, 551, 0)
  sides.addColorStop(0, "transparent")
  sides.addColorStop(0.19, "#000")
  sides.addColorStop(0.85, "#000")
  sides.addColorStop(1, "transparent")
  for (const mask of [bottom, sides]) {
    c.fillStyle = mask
    c.fillRect(0, 0, 551, 529)
  }
  return canvas
}

export async function vatoCards(text: string, topic: string, reference: string, type: string, firstOnly = false) {
  const photo = new Image()
  photo.src = "/img/gunatitanand-cut.webp"
  const [measure] = await Promise.all([vatoMeasure(), photo.decode()])
  const pages = vatoLayout(measure, text)
  const portrait = makePortrait(photo)
  const [chapter, number] = reference.split("/")
  const files: Blob[] = []
  // Reuse one full-size canvas, even for the longest Vato.
  const canvas = Object.assign(document.createElement("canvas"), { width })
  const c = canvas.getContext("2d")!
  for (const [i, { height, lines }] of pages.entries()) {
    canvas.height = height
    const glow = c.createRadialGradient(281, 248, 0, 281, 248, 780)
    glow.addColorStop(0, "#995323")
    glow.addColorStop(0.41, "#572912")
    glow.addColorStop(0.73, "#2a160f")
    glow.addColorStop(1, "#1c100d")
    c.fillStyle = glow
    c.fillRect(0, 0, width, height)
    c.drawImage(portrait, 32, 76)
    c.strokeStyle = "#ecb56a65"
    c.lineWidth = 2
    c.beginPath()
    c.roundRect(30, 30, width - 60, height - 60, 28)
    c.stroke()
    c.textAlign = "right"
    c.fillStyle = gold
    c.font = title
    c.fillText("સ્વામીની વાતો", 1004, 260, 488)
    c.fillStyle = "#fff1da"
    const { labels, size } = vatoTopic(c, topic)
    labels.forEach((s, k) => c.fillText(s, 1004, 348 + k * size * 1.32, 454))
    c.font = "bold 194px Georgia, serif"
    c.fillStyle = gold
    c.fillText("“", 1004, 556)
    c.textAlign = "left"
    c.fillStyle = "#fff4e5"
    c.font = body
    lines.forEach((s, k) => c.fillText(s, 86, 713 + k * lineHeight, bodyWidth))
    c.beginPath()
    c.moveTo(86, height - 190)
    c.lineTo(994, height - 190)
    c.stroke()
    c.fillStyle = gold
    c.font = `600 43px ${sans}`
    c.fillText(`પ્રકરણ ${chapter} · વાત ${number}`, 86, height - 93, 446)
    c.textAlign = "right"
    c.fillStyle = "#ffe8c6"
    c.font = `500 43px ${sans}`
    c.fillText(
      pages.length === 1 ? "ગુણાતીતાનંદ સ્વામી" : `ભાગ ${guDigits(i + 1)} / ${guDigits(pages.length)}`,
      994,
      height - 93,
      450,
    )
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
