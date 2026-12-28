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
        const { shareLayout, shareMeasure, shareTopic } = await import("/src/lib/shareCard.ts")
        const { load } = await import("/src/library.ts")
        const ctx = await shareMeasure()
        const result = {}
        for (const book of ["yg", "vach", "sv", "sd"]) {
          const { unique, data } = await load(book)
          if (book === "sv")
            for (const topic of Object.keys(data)) {
              const { labels } = shareTopic(ctx, topic)
              if (labels.length > 2 || labels.join(" ") !== topic.trim().replace(/\s+/g, " "))
                throw Error("topic " + topic)
            }
          const counts = { single: 0, two: 0, multiple: 0, total: 0, maxParts: 0 }
          const entries = new Map(unique.map(item => [item.quote.vachno + "|" + item.quote.text, item]))
          for (const [topic, subs] of Object.entries(data))
            for (const sub of subs)
              for (const quote of sub.quotes ?? [])
                entries.set(quote.vachno + "|" + quote.text, { topic, sub: sub.name, quote })
          for (const item of entries.values()) {
            const { quote } = item
            if (quote.vachno <= -501) continue
            const pages = shareLayout(ctx, item)
            if (book === "sv" && !/^[૦-૯]+\/[૦-૯]+$/.test(quote.vach)) throw Error("reference " + quote.vach)
            if (!pages.length || pages.flatMap((p) => p.lines).join(" ") !== quote.text.trim().replace(/\s+/g, " "))
              throw Error("text changed " + quote.vach)
            const step = (book === "yg" ? 67.5 : 60) * 1.55
            const lengths = pages.map(p => p.lines.length)
            if (Math.max(...lengths) - Math.min(...lengths) > 1 ||
                Math.ceil(lengths.reduce((a,b) => a+b, 0) / 15) !== pages.length) throw Error("balance " + quote.vach)
            for (const p of pages) {
              if (!p.lines.length || p.lines.length > 15 || p.lineHeight !== step ||
                  p.referenceY !== p.textY + (p.lines.length - 1) * step + 105 ||
                  p.height !== Math.ceil(p.brandY + 70)) throw Error("overflow " + quote.vach)
              for (const line of p.lines) {
                const m = ctx.measureText(line)
                const scale = Math.min(1, 960 / m.width)
                if (60 - scale * m.actualBoundingBoxLeft < 32 || 60 + scale * m.actualBoundingBoxRight > 1048)
                  throw Error("border " + quote.vach)
              }
            }
            counts[pages.length > 1 ? "multiple" : "single"]++
            counts.total++
            if (pages.length === 2) counts.two++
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
