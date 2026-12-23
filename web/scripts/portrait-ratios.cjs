// Run with the local Vite dev server. Measures the same portrait layout for all books.
const pp = require("puppeteer-core")
;(async () => {
  const browser = await pp.launch({ channel: "chrome" })
  try {
    const p = await browser.newPage()
    await p.goto(process.env.APP_URL || "http://127.0.0.1:4293/")
    await p.waitForSelector("main h1")
    console.log(
      await p.evaluate(async () => {
        const { portraitLayout, portraitMeasure } = await import("/src/lib/portraitShare.ts")
        const { vatoLayout, vatoMeasure, vatoTopic } = await import("/src/lib/vatoShare.ts")
        const sv = await vatoMeasure()
        const { load } = await import("/src/library.ts")
        const ctx = await portraitMeasure()
        const result = {}
        for (const book of ["yg", "vach", "sv"]) {
          const { unique, data } = await load(book)
          if (book === "sv")
            for (const topic of Object.keys(data)) {
              const { labels } = vatoTopic(sv, topic)
              if (labels.length > 2 || labels.join(" ") !== topic.trim().replace(/\s+/g, " "))
                throw Error("topic " + topic)
            }
          const counts = { 1350: 0, 1620: 0, 1920: 0, multiple: 0, total: 0, maxParts: 0 }
          for (const { quote } of unique) {
            if (quote.vachno <= -501) continue
            const vat = book === "sv" ? vatoLayout(sv, quote.text) : null
            const { height, pages, size } = vat
              ? { height: vat[0].height, pages: vat.map((p) => p.lines), size: 67.5 }
              : portraitLayout(ctx, quote.text)
            if (vat) {
              if (!/^[૦-૯]+\/[૦-૯]+$/.test(quote.vach)) throw Error("reference " + quote.vach)
              for (const [i, p] of vat.entries()) {
                if (i < vat.length - 1 && p.lines.length !== 10) throw Error("underfilled " + quote.vach)
                if (p.height > 1920 || 713 + (p.lines.length - 1) * 104.625 + 28 >= p.height - 190)
                  throw Error("footer " + quote.vach)
              }
            }
            if (!pages.length || pages.flat().join(" ") !== quote.text.trim().replace(/\s+/g, " "))
              throw Error("text changed " + quote.vach)
            for (const lines of pages) {
              if (!lines.length || lines.length > 10) throw Error("overflow " + quote.vach)
              if (book === "yg" && lines.some((line) => ctx.measureText(line).width > 908))
                throw Error("width " + quote.vach)
              if (!vat && (size === 86 ? 637 : 540) + 108 + size * (1.45 + 1.55 * (lines.length - 1)) > height - 190)
                throw Error("footer " + quote.vach)
            }
            counts[pages.length > 1 ? "multiple" : height]++
            counts.total++
            counts.maxParts = Math.max(counts.maxParts, pages.length)
          }
          result[book] = counts
        }
        return result
      }),
    )
  } finally {
    await browser.close()
  }
})()
