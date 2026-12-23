// Same crop and type at every height. Coordinates are in exported image pixels.
const width = 1080
const serif = '"Noto Serif Gujarati Variable", serif'
const sans = '"Noto Sans Gujarati Variable", sans-serif'
const digits = (n: number) => String(n).replace(/\d/g, (d) => "૦૧૨૩૪૫૬૭૮૯"[+d])
const bodyFont = (size: number) => `550 ${size}px ${serif}`

export async function portraitMeasure() {
  await Promise.all([
    document.fonts.load(bodyFont(67.5), "પ્રાર્થના"),
    document.fonts.load(`700 90px ${serif}`, "યોગી ગીતા"),
    document.fonts.load(`600 48px ${sans}`, "જીવન ભાવના"),
  ])
  return document.createElement("canvas").getContext("2d")!
}

export function portraitLayout(ctx: CanvasRenderingContext2D, text: string) {
  const wrap = (size: number) => {
    ctx.font = bodyFont(size)
    const lines: string[] = []
    for (const paragraph of text.trim().split(/\n+/)) {
      let line = ""
      for (const word of paragraph.trim().split(/\s+/)) {
        const next = line ? line + " " + word : word
        if (line && ctx.measureText(next).width > 907) {
          lines.push(line)
          line = word
        } else line = next
      }
      if (line) lines.push(line)
    }
    return lines
  }
  if (text.length < 52) {
    const tiny = wrap(86)
    if (tiny.length <= 3) return { size: 86, height: 1350, pages: [tiny] }
  }
  const lines = wrap(67.5)
  const pages: string[][] = []
  // Keep pages balanced, preferring sentence endings near each break.
  const count = Math.ceil(lines.length / 10)
  for (let left = count, start = 0; left > 0; left--) {
    const ideal = start + Math.ceil((lines.length - start) / left)
    const end =
      left === 1
        ? lines.length
        : ([ideal, ideal - 1, ideal + 1].find(
            (i) => i <= start + 10 && lines.length - i <= (left - 1) * 10 && /[.!?।…]["”]?$/.test(lines[i - 1]),
          ) ?? ideal)
    pages.push(lines.slice(start, end))
    start = end
  }
  const longest = Math.max(...pages.map((p) => p.length))
  return { size: 67.5, height: longest <= 4 ? 1350 : longest <= 7 ? 1620 : 1920, pages }
}

export async function portraitCards(text: string, reference: string, author: string, src: string, type: string) {
  const photo = new Image()
  photo.src = src
  const [measure] = await Promise.all([portraitMeasure(), photo.decode()])
  const { size, height, pages } = portraitLayout(measure, text)
  const canvas = Object.assign(document.createElement("canvas"), { width, height })
  const c = canvas.getContext("2d")!
  const files: Blob[] = []
  const bg = "#101d2c",
    accent = "#ffb968",
    cream = "#fff6e7"
  for (const [index, lines] of pages.entries()) {
    c.fillStyle = bg
    c.fillRect(0, 0, width, height)
    const crop = (photo.width * 702) / 756
    c.drawImage(photo, 0, (photo.height - crop) * 0.56, photo.width, crop, 324, 0, 756, 702)
    for (const fade of [c.createLinearGradient(324, 0, 664, 0), c.createLinearGradient(0, 702, 0, 456)]) {
      fade.addColorStop(0, bg)
      fade.addColorStop(1, bg + "00")
      c.fillStyle = fade
      c.fillRect(323, 0, 757, 703)
    }
    c.strokeStyle = "#e5b68365"
    c.lineWidth = 2
    c.beginPath()
    c.roundRect(30, 30, width - 60, height - 60, 32)
    c.stroke()
    c.textAlign = "left"
    c.fillStyle = accent
    c.font = `700 90px ${serif}`
    c.fillText("યોગી ગીતા", 86, 221)
    c.fillStyle = cream
    c.font = `500 46px ${sans}`
    c.fillText(reference, 86, 305, 410)
    if (pages.length > 1) {
      c.fillStyle = accent
      c.font = `600 40px ${sans}`
      c.fillText(`ભાગ ${digits(index + 1)} / ${digits(pages.length)}`, 86, 387)
    }
    const top = size === 86 ? 637 : 540
    c.fillStyle = accent
    c.font = "bold 192px Georgia, serif"
    c.fillText("“", 82, top + 116)
    c.fillStyle = cream
    c.font = bodyFont(size)
    lines.forEach((line, i) => c.fillText(line, 86, top + 108 + size * (1.12 + i * 1.55), 908))
    c.beginPath()
    c.moveTo(86, height - 190)
    c.lineTo(994, height - 190)
    c.stroke()
    c.textAlign = "center"
    c.fillStyle = accent
    c.font = `600 48px ${sans}`
    c.fillText(author, width / 2, height - 94, 908)
    files.push(
      await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Image export failed"))), type, 0.92),
      ),
    )
  }
  canvas.width = 0
  return files
}
