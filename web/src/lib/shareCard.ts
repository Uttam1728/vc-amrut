import type { Item } from "./store"
import { isSV, refName, titles, vachName } from "./data"
import { yogiPortrait } from "./portraitShare"
import { guDigits } from "./vato"

const width = 1080
const bodyWidth = 907
const lineHeight = 104.625
const serif = '"Noto Serif Gujarati Variable", serif'
const sans = '"Noto Sans Gujarati Variable", sans-serif'
const body = `550 67.5px ${serif}`
const title = `700 77px ${serif}`
const gold = "#ffbd6c"

export async function shareMeasure() {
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

export function shareLayout(ctx: CanvasRenderingContext2D, { quote }: Item) {
  const text = quote.text
  ctx.font = `400 40px ${sans}`
  const caption = wrap(ctx, titles[quote.vachno] ?? "", bodyWidth)
  const capacity = Math.max(1, 10 - Math.ceil((caption.length * 54) / lineHeight))
  function layout(lines: string[]) {
    const referenceY = 713 + (lines.length - 1) * lineHeight + 105
    const brandY = referenceY + caption.length * 54 + 84
    return { lines, referenceY, brandY, caption, height: Math.ceil(brandY + 70) }
  }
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
    if (page.length < capacity - 1) {
      page.push(line)
      line = word
      continue
    }
    // Fill the last line, moving any words after its last punctuation to the next page.
    const cut = /[.!?।…,:;]["”’']?$/u.test(line) ? null : line.match(/^(.+[.!?।…,:;]["”’']?)\s+(.+)$/u)
    page.push(cut ? cut[1] : line)
    pages.push(layout(page))
    page = []
    line = word
    if (cut) {
      const carry = cut[2] + " " + word
      if (ctx.measureText(carry).width <= bodyWidth) line = carry
      else page.push(cut[2])
    }
  }
  if (line) page.push(line)
  pages.push(layout(page))
  return pages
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

function makePortrait(photo: HTMLImageElement, sv: boolean) {
  const canvas = Object.assign(document.createElement("canvas"), { width: 551, height: 529 })
  const c = canvas.getContext("2d")!
  if (!sv) c.drawImage(photo, 0, 0, 551, 529)
  else c.drawImage(photo, -248, 0, 1052, (1052 * photo.height) / photo.width)
  c.globalCompositeOperation = "destination-in"
  const bottom = c.createLinearGradient(0, sv ? 296 : 350, 0, 525)
  bottom.addColorStop(0, "#000")
  bottom.addColorStop(1, "transparent")
  const sides = c.createLinearGradient(0, 0, 551, 0)
  sides.addColorStop(0, "transparent")
  sides.addColorStop(0.19, "#000")
  sides.addColorStop(0.85, "#000")
  sides.addColorStop(1, "transparent")
  for (const mask of sv ? [bottom, sides] : [bottom]) {
    c.fillStyle = mask
    c.fillRect(0, 0, 551, 529)
  }
  return canvas
}

export async function quoteCards(item: Item, type: "image/jpeg" | "image/png" = "image/jpeg", firstOnly = false) {
  const q = item.quote
  const yg = q.vachno < 0,
    sv = isSV(q.vachno)
  const photo = new Image()
  photo.src = yg ? "/yogi-cover.webp" : sv ? "/img/gunatitanand-cut.webp" : "/img/maharaj-cut.webp"
  const [measure] = await Promise.all([shareMeasure(), photo.decode()])
  const pages = shareLayout(measure, item)
  const portrait = yg ? yogiPortrait(photo) : makePortrait(photo, sv)
  const reference = yg
    ? q.vach === "4-0"
      ? "પ્રમુખસ્વામી મહારાજ"
      : "બ્રહ્મસ્વરૂપ યોગીજી મહારાજ"
    : sv
      ? q.vach
      : vachName(q.vach)
  const files: Blob[] = []
  // Reuse one full-size canvas, even for the longest quotes.
  const canvas = Object.assign(document.createElement("canvas"), { width })
  const c = canvas.getContext("2d")!
  for (const [i, { height, lines, referenceY, brandY, caption }] of pages.entries()) {
    canvas.height = height
    if (yg) {
      c.fillStyle = "#101d2c"
      c.fillRect(0, 0, width, height)
      c.drawImage(portrait, 421, 0)
    } else {
      const glow = c.createRadialGradient(281, 248, 0, 281, 248, 780)
      if (sv) {
        glow.addColorStop(0, "#995323")
        glow.addColorStop(0.41, "#572912")
        glow.addColorStop(0.73, "#2a160f")
        glow.addColorStop(1, "#1c100d")
      } else {
        glow.addColorStop(0, "#573320")
        glow.addColorStop(1, "#1c120e")
      }
      c.fillStyle = glow
      c.fillRect(0, 0, width, height)
      c.drawImage(portrait, sv ? 32 : 43, sv ? 76 : 65)
    }
    c.strokeStyle = "#ecb56a65"
    c.lineWidth = 2
    c.beginPath()
    c.roundRect(30, 30, width - 60, height - 60, 28)
    c.stroke()
    c.textAlign = yg ? "left" : "right"
    c.fillStyle = gold
    c.font = sv ? title : `700 90px ${serif}`
    c.fillText(yg ? "યોગી ગીતા" : sv ? "સ્વામીની વાતો" : "વચનામૃત", yg ? 86 : 1004, yg ? 221 : sv ? 260 : 242, 488)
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
    } else if (sv) {
      const { labels, size } = shareTopic(c, item.topic)
      labels.forEach((s, k) => c.fillText(s, 1004, 348 + k * size * 1.32, 454))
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
    c.fillText("“", yg ? 82 : 1004, yg ? 594 : sv ? 590 : 620)
    c.textAlign = "left"
    c.fillStyle = "#fff4e5"
    c.font = body
    lines.forEach((s, k) => c.fillText(s, 86, 713 + k * lineHeight, bodyWidth))
    c.fillStyle = gold
    c.font = `600 46px ${sans}`
    c.fillText(reference, 86, referenceY, pages.length > 1 ? 610 : 907)
    c.fillStyle = "#ffe8c6"
    c.font = `500 43px ${sans}`
    c.textAlign = "right"
    if (pages.length > 1) c.fillText(`ભાગ ${guDigits(i + 1)} / ${guDigits(pages.length)}`, 994, referenceY, 280)
    else if (sv) c.fillText("ગુણાતીતાનંદ સ્વામી", 994, referenceY, 450)
    c.textAlign = "left"
    c.font = `400 40px ${sans}`
    caption.forEach((s, k) => c.fillText(s, 86, referenceY + 58 + k * 54, bodyWidth))
    c.beginPath()
    c.moveTo(86, brandY - 12)
    c.lineTo(456, brandY - 12)
    c.moveTo(624, brandY - 12)
    c.lineTo(994, brandY - 12)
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
