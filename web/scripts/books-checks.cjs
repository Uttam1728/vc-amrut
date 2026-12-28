const pp = require("puppeteer-core"),
  assert = require("node:assert/strict")
;(async () => {
  const b = await pp.launch({ channel: "chrome" })
  try {
    const p = await b.newPage(),
      cdp = await p.createCDPSession(),
      base = process.env.APP_URL || "http://127.0.0.1:4270"
    await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true })
    const wait = (n) => new Promise((r) => setTimeout(r, n))
    let docs = 0,
      failed = []
    p.setDefaultTimeout(5500)
    p.on("pageerror", (e) => {
      failed.push(e.message)
      console.log("error", e.message)
    })
    p.on("request", (r) => {
      if (r.resourceType() === "document") docs++
    })
    p.on("requestfailed", (r) => console.log("failed", r.url().slice(-52)))
    await p.evaluateOnNewDocument(() => {
      const stats = (window.stats = { blank: 0, loading: 0, late: 0, times: [] })
      let start, book
      document.addEventListener(
        "click",
        (e) => {
          if (e.target.closest('[aria-label="ગ્રંથ · Book"]')) {
            start = performance.now()
            book = document.querySelector("main h1")?.textContent
          }
        },
        true,
      )
      const frame = () => {
        if (start) {
          const h = document.querySelector("main header")
          if (!h) stats.blank++
          if (document.querySelector("[aria-busy=true]")) stats.loading++
          if (h && !h.querySelector("img:not([hidden])").naturalWidth) stats.late++
          if (h && h.querySelector("h1").textContent !== book) {
            stats.times.push(Math.round(performance.now() - start))
            start = 0
          }
        }
        requestAnimationFrame(frame)
      }
      requestAnimationFrame(frame)
    })
    await p.goto(base)
    await p.waitForSelector("main h1")
    await p.waitForFunction(() => navigator.serviceWorker.controller !== null, { timeout: 25000 })
    console.log(
      "cache",
      await p.evaluate(async () => {
        const c = await caches.open((await caches.keys())[0])
        const reqs = await c.keys()
        return [
          reqs.length,
          reqs.filter((r) => r.url.includes("yogi-pages")).length,
          (await Promise.all(reqs.map(async (r) => (await (await c.match(r)).blob()).size))).reduce((a, b) => a + b, 0),
        ]
      }),
    )
    const heap = async () => {
      await cdp.send("HeapProfiler.collectGarbage")
      return Math.round((await p.metrics()).JSHeapUsedSize / 1e5) / 10
    }
    console.log("first MB", await heap())
    await p.setOfflineMode(true)
    const open = 'main header button[aria-label^="ગ્રંથ બદલો"]',
      names = ["વચનામૃત", "સ્વામીની વાતો", "યોગી ગીતા"],
      group = "[data-slot=drawer-popup] [role=group] button"
    const click = async (i) => {
      await p.tap(open)
      await p.waitForSelector(group)
      await wait(450) // the sheet slides up
      await p.tap(group + ":nth-child(" + (i + 1) + ")")
      await p.waitForFunction((s, n) => document.querySelector(s)?.ariaLabel.endsWith(n), {}, open, names[i])
      await wait(450) // and closes
      await wait(75)
      assert.equal(await p.$$eval("[aria-roledescription=carousel]", (a) => a.length), 1)
      assert.ok((await p.$$eval('button[aria-label*="Not now"]', (a) => a.length)) <= (i === 2 ? 0 : 1))
    }
    const loop = async () => {
      for (const i of [1, 2, 0, 2, 1, 0]) await click(i)
    }
    await loop()
    console.log("first cycle", await p.evaluate(() => window.stats), await heap())
    for (let i = 0; i < 3; i++) await loop()
    console.log("repeated", await p.evaluate(() => window.stats), await heap(), docs)
    assert.equal(docs, 1)
    assert.equal(await p.evaluate(() => window.stats.late), 0)
    assert.equal(await p.evaluate(() => window.stats.blank + window.stats.loading), 0)
    await click(2)
    await p.reload()
    await p.waitForSelector("main h1")
    console.log("reopen", await p.$eval("main h1", (e) => e.textContent))
    await p.tap("nav.fixed a:nth-child(2)")
    await p.waitForSelector(".section-grid")
    await p.tap(".section-grid a:nth-child(2)")
    await p.waitForSelector("figure[aria-hidden=false] img")
    console.log(
      "page",
      await p.$eval("figure[aria-hidden=false] img", async (e) => {
        await e.decode()
        return e.naturalWidth
      }),
    )
    await p.tap('button[aria-label="પાછા જાઓ"]')
    await p.waitForSelector(".section-grid")
    await p.goto(base) // the sections screen no longer links Home from a banner
    await p.waitForSelector("main h1")
    for (const i of [1, 0]) {
      await click(i)
      await p.reload()
      await p.waitForSelector("main h1")
      console.log("reopen", await p.$eval("main h1", (e) => e.textContent))
      await p.tap("nav.fixed a:nth-child(3)")
      await p.waitForSelector("main section[data-g] a")
      await p.$eval("main section[data-g] a", (e) => e.click())
      await p.waitForSelector("figure[aria-hidden=false] blockquote")
      await p.tap('button[aria-label="પાછા જાઓ"]')
      await p.waitForSelector("main section[data-g]")
      await p.tap('button[aria-label="પાછા જાઓ"]')
      await p.waitForSelector("main h1")
    }
    assert.deepEqual(failed, [])
    console.log("PASS")
  } finally {
    await b.close()
  }
})().then(() => process.exit(0)) // Chrome's crash reporter can hold our pipe open for minutes
