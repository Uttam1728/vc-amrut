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
        for (const book of ["yg", "vach", "sv"]) {
          const { unique, data } = await load(book)
          if (book === "sv")
            for (const topic of Object.keys(data)) {
              const { labels } = shareTopic(ctx, topic)
              if (labels.length > 2 || labels.join(" ") !== topic.trim().replace(/\s+/g, " "))
                throw Error("topic " + topic)
            }
          const counts = { single: 0, multiple: 0, total: 0, maxParts: 0 }
          for (const item of unique) {
            const { quote } = item
            if (quote.vachno <= -501) continue
            const pages = shareLayout(ctx, item)
            if (book === "sv" && !/^[૦-૯]+\/[૦-૯]+$/.test(quote.vach)) throw Error("reference " + quote.vach)
            if (!pages.length || pages.flatMap((p) => p.lines).join(" ") !== quote.text.trim().replace(/\s+/g, " "))
              throw Error("text changed " + quote.vach)
            for (const [i, p] of pages.entries()) {
              const capacity = 10 - Math.ceil((p.caption.length * 54) / 104.625)
              if (i < pages.length - 1 && p.lines.length !== capacity) throw Error("underfilled " + quote.vach)
              if (
                !p.lines.length ||
                p.lines.length > capacity ||
                p.height > 1920 ||
                p.referenceY - (713 + (p.lines.length - 1) * 104.625) !== 105 ||
                p.brandY + 70 > p.height
              )
                throw Error("overflow " + quote.vach)
            }
            counts[pages.length > 1 ? "multiple" : "single"]++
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
