// "PDF" = a clean print layout + the browser's own Save-as-PDF. Browsers shape Gujarati perfectly when
// printing, which JS PDF libraries don't — and it works on phones (iOS: Share → Save to Files; Android: Save as PDF).
import { readBook } from "@/lib/store"

const bookName = () => ({ vach: "વચનામૃત", sv: "સ્વામીની વાતો", sd: "સત્સંગ દીક્ષા", bv: "બ્રહ્મવિદ્યાનો પાઠ" })[readBook()]
const appName = () => ({ vach: "અમૃત બિંદુ", sv: "સ્વામીની વાતો", sd: "સત્સંગ દીક્ષા", bv: "બ્રહ્મવિદ્યાનો પાઠ" })[readBook()]
const unit = () => ({ vach: "અમૃત બિંદુ", sv: "વાતો", sd: "કાર્ડ", bv: "પાઠ" })[readBook()]

/** The book's colour on paper: words, the line under the title, the line beside each quote. */
const inks = () => ({ vach: ["#b8651d", "#d9822b", "#f1d7b8"], sv: ["#80561a", "#b98a45", "#ecd9b5"], sd: ["#7d3520", "#b8694e", "#eccabb"], bv: ["#13615f", "#4a9a97", "#c4e2e0"] })[readBook()]

export type PrintQuote = { reference: string; title?: string; where?: string; text: string; shlok?: string }
export type PrintSection = { name?: string; quotes: PrintQuote[] }

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!)

export function printPdf({ title, subtitle, sections, site }: { title: string; subtitle?: string; sections: PrintSection[]; site: string }) {
  const count = sections.reduce((n, s) => n + s.quotes.length, 0)
  const date = new Date().toLocaleDateString("gu-IN", { day: "numeric", month: "long", year: "numeric" })
  const root = document.createElement("div")
  root.id = "print-root"
  const [accent, rule] = inks()
  root.style.setProperty("--pr", accent)
  root.style.setProperty("--pr-rule", rule)
  root.innerHTML = `
    <header>
      <p class="pr-app">${appName()}</p>
      <h1>${esc(title)}</h1>
      ${subtitle ? `<p class="pr-sub">${esc(subtitle)}</p>` : ""}
      <p class="pr-meta">${count} ${unit()} · ${date} · ${esc(site)}</p>
    </header>
    ${sections.map((s) => `
      <section>
        ${s.name ? `<h2>${esc(s.name)}</h2>` : ""}
        ${s.quotes.map((q, k) => `
          <article>
            <p class="pr-ref"><span class="pr-n">${k + 1}.</span> ${esc(q.reference)}${q.title ? ` <span class="pr-title">· ${esc(q.title)}</span>` : ""}</p>
            ${q.where ? `<p class="pr-where">${esc(q.where)}</p>` : ""}
            <blockquote>${q.shlok ? `<p class="pr-shlok">${esc(q.shlok).replace(/\n/g, "<br>")}</p>` : ""}${esc(q.text)}</blockquote>
          </article>`).join("")}
      </section>`).join("")}
    <footer>${esc(site)}</footer>`
  document.getElementById("print-root")?.remove() // left over if a phone never reported the last print closing
  document.body.append(root)
  const prevTitle = document.title
  document.title = `${title}${subtitle ? ` – ${subtitle}` : ""} · ${bookName()}` // becomes the PDF's file name
  // Resolves when the print/PDF window closes, so the button can show "ready".
  return new Promise<void>((resolve) => {
    const done = () => (root.remove(), (document.title = prevTitle), removeEventListener("afterprint", done), resolve())
    addEventListener("afterprint", done)
    // a short beat so the "making PDF…" state is seen and fonts/layout settle before the dialog snapshots the page
    setTimeout(() => window.print(), 350)
    // If a phone never reports the print window closing, free the button after a while (keep the page until then).
    setTimeout(resolve, 20000)
  })
}

// ── Phones: a real PDF file ──────────────────────────────────────────────────────────────────────────────────
// iPhone home-screen apps ignore window.print(), and installed Android apps can't print either, so on phones we draw
// the same layout on A4 canvases (the browser shapes Gujarati correctly on a canvas too), put each page into a small
// hand-written PDF as a JPEG, and hand the file to the share sheet (Save to Files, WhatsApp, Print…).
// ponytail: pages are pictures, so the text isn't selectable; fine for reading and sharing, desktop keeps the print path.

const PW = 1240, PH = 1754, M = 110 // A4 at 150 dpi; side margin
const SERIF = '"Noto Serif Gujarati Variable", serif'
const SANS = '"Geist Variable", "Noto Sans Gujarati Variable", sans-serif'
const INK = "#1a1612", SOFT = "#6f6458"

/** Phones (touch screens, installed apps) get a PDF file; computers use the print dialog. */
export const wantsPdfFile = () =>
  matchMedia("(pointer: coarse)").matches || matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true

function wrapLines(ctx: CanvasRenderingContext2D, text: string, width: number) {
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

export async function pdfFile({ title, subtitle, sections, site }: { title: string; subtitle?: string; sections: PrintSection[]; site: string }): Promise<File> {
  await Promise.all([document.fonts.load(`600 40px ${SERIF}`), document.fonts.load(`500 30px ${SERIF}`), document.fonts.load(`600 26px ${SANS}`)])
  const canvas = document.createElement("canvas")
  canvas.width = PW; canvas.height = PH
  const ctx = canvas.getContext("2d")!
  ctx.textBaseline = "alphabetic"
  const pages: Uint8Array[] = []
  const bottom = PH - 120
  let y = 0
  const finish = async () => { // footer, then keep the page as JPEG bytes (one canvas reused: big PDFs stay light on memory)
    ctx.font = `500 20px ${SANS}`; ctx.fillStyle = SOFT
    ctx.textAlign = "left"; ctx.fillText(site, M, PH - 60)
    ctx.textAlign = "right"; ctx.fillText(String(pages.length + 1), PW - M, PH - 60); ctx.textAlign = "left"
    const blob = await new Promise<Blob>((ok) => canvas.toBlob((b) => ok(b!), "image/jpeg", 0.82))
    pages.push(new Uint8Array(await blob.arrayBuffer()))
  }
  const [accent, rule, side] = inks()
  const newPage = async () => { if (y) await finish(); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, PW, PH); y = 100 }
  const room = async (h: number) => { if (y + h > bottom) await newPage() }
  const text = (s: string, font: string, color: string, x = M) => { ctx.font = font; ctx.fillStyle = color; ctx.fillText(s, x, y) }

  await newPage()
  const count = sections.reduce((n, s) => n + s.quotes.length, 0)
  const date = new Date().toLocaleDateString("gu-IN", { day: "numeric", month: "long", year: "numeric" })
  y += 26; text(appName(), `600 26px ${SANS}`, accent)
  ctx.font = `600 46px ${SERIF}`
  for (const l of wrapLines(ctx, title, PW - 2 * M)) { y += 64; text(l, `600 46px ${SERIF}`, INK) }
  if (subtitle) { y += 44; text(subtitle, `500 30px ${SERIF}`, INK) }
  y += 40; text(`${count} ${unit()} · ${date} · ${site}`, `400 22px ${SANS}`, SOFT)
  y += 26; ctx.fillStyle = rule; ctx.fillRect(M, y, PW - 2 * M, 4); y += 30

  for (const s of sections) {
    if (s.name) { await room(140); y += 54; text(s.name, `600 34px ${SERIF}`, INK); y += 14 }
    for (const [k, q] of s.quotes.entries()) {
      ctx.font = `500 30px ${SERIF}`
      const verse = q.shlok?.split("\n").flatMap((l) => wrapLines(ctx, l, PW - 2 * M - 30)) ?? []
      const lines = [...verse, ...wrapLines(ctx, q.text, PW - 2 * M - 30)]
      await room(46 + (q.where ? 34 : 0) + Math.min(lines.length, 3) * 52) // keep the heading with its first lines
      y += 46
      text(`${k + 1}. ${q.reference}`, `600 26px ${SANS}`, accent)
      if (q.title) { const w = ctx.measureText(`${k + 1}. ${q.reference}`).width; text(` · ${q.title}`, `400 24px ${SANS}`, SOFT, M + w) }
      if (q.where) { y += 34; text(q.where, `400 22px ${SANS}`, SOFT) }
      y += 12
      for (const [i, l] of lines.entries()) {
        if (verse.length && i === verse.length) y += 12
        if (y + 52 > bottom) await newPage()
        y += 52
        ctx.fillStyle = side; ctx.fillRect(M, y - 38, 4, 52) // the quote's side rule
        text(l, `500 30px ${SERIF}`, i < verse.length ? accent : INK, M + 30)
      }
      y += 18
    }
  }
  await finish()
  const name = `${title}${subtitle ? ` – ${subtitle}` : ""} · ${bookName()}.pdf`.replace(/[\\/:*?"<>|]/g, "-")
  return new File([buildPdf(pages)], name, { type: "application/pdf" })
}

/** The smallest valid PDF: one full-page JPEG per page (DCTDecode), A4 size. */
function buildPdf(pages: Uint8Array[]): Blob {
  const enc = new TextEncoder(), parts: Uint8Array[] = [], offs: number[] = []
  let len = 0
  const push = (x: string | Uint8Array) => { const b = typeof x === "string" ? enc.encode(x) : x; parts.push(b); len += b.length }
  const obj = (n: number, ...body: (string | Uint8Array)[]) => { offs[n] = len; push(`${n} 0 obj\n`); body.forEach(push); push("\nendobj\n") }
  const A4W = 595.28, A4H = 841.89
  push("%PDF-1.4\n"); push(new Uint8Array([37, 226, 227, 207, 211, 10])) // binary marker line
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>")
  obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${3 + 3 * i} 0 R`).join(" ")}] >>`)
  pages.forEach((jpg, i) => {
    const p = 3 + 3 * i, draw = `q ${A4W} 0 0 ${A4H} 0 0 cm /I Do Q`
    obj(p, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4W} ${A4H}] /Resources << /XObject << /I ${p + 2} 0 R >> >> /Contents ${p + 1} 0 R >>`)
    obj(p + 1, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`)
    obj(p + 2, `<< /Type /XObject /Subtype /Image /Width ${PW} /Height ${PH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`, jpg, "\nendstream")
  })
  const size = 3 + 3 * pages.length, xref = len
  push(`xref\n0 ${size}\n0000000000 65535 f \n${offs.slice(1).map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`)
  push(`trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`)
  return new Blob(parts as BlobPart[], { type: "application/pdf" })
}

/** Share sheet if the phone can share files; otherwise a download. Must run inside a tap (iPhone requires it).
 *  `last`: this is already the user's second tap, so if sharing is still refused, download instead. */
export async function sharePdf(file: File, last = false) {
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: file.name.replace(/\.pdf$/, "") }); return "shared" }
    catch (e) { if ((e as Error).name === "AbortError") return "cancelled"; if ((e as Error).name === "NotAllowedError" && !last) return "needs-tap" }
  }
  const url = URL.createObjectURL(file), a = Object.assign(document.createElement("a"), { href: url, download: file.name })
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return "downloaded"
}
