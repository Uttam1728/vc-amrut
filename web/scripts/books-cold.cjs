const pp = require("puppeteer-core"),
  assert = require("node:assert/strict")
;(async () => {
  const b = await pp.launch({ channel: "chrome" })
  try {
    const url = process.env.APP_URL || "http://127.0.0.1:4270"
    const wait = (ms) => new Promise((r) => setTimeout(r, ms))
    const initial = await b.newPage()
    await initial.goto(url + "/?phone")
    await initial.waitForFunction(() => !!navigator.serviceWorker.controller, { timeout: 20000 })
    await initial.evaluate(() => {
      localStorage.glass = "1"
      localStorage.theme = "light"
      localStorage.swipeHint = "1"
    })
    await initial.close()
    const p = await b.newPage(),
      errors = []
    p.on("pageerror", (e) => errors.push(e.message))
    p.setDefaultTimeout(7000)
    await p.setCacheEnabled(false)
    await p.setOfflineMode(true)
    await p.goto(url + "/yogi-gita?phone")
    const f = await p.waitForFrame((f) => f.url().endsWith("/yogi-gita"))
    await f.waitForSelector("main h1")
    console.log("cold offline", await f.$eval("main h1", (e) => e.textContent))
    const open = 'header button[aria-label^="ગ્રંથ બદલો"]', s = "[data-slot=drawer-popup] [role=group] button"
    const names = ["વચનામૃત", "સ્વામીની વાતો", "યોગી ગીતા"]
    const choose = async (i, f) => {
      await f.waitForSelector("main " + open)
      await f.$$eval("main " + open, (all) => (all.find((b) => b.getClientRects().length) ?? all[0]).click()) // hidden while searching on a phone
      await f.waitForSelector(s)
      await wait(450)
      await f.$eval(s + ":nth-child(" + (i + 1) + ")", (b) => b.click())
      await f.waitForFunction((o, n) => document.querySelector("main " + o)?.ariaLabel.endsWith(n), {}, open, names[i])
      await wait(450)
    }
    for (const i of [0, 1, 2]) {
      await choose(i, f)
      await wait(400)
      console.log("glass", await f.$eval("main h1", (e) => e.textContent))
      assert.ok(await f.$("nav[data-glass-host]"))
    }
    assert.equal(await f.$$eval('button[aria-label*="Not now"]', (a) => a.length), 0)
    assert.equal(await f.$$eval("[aria-roledescription=carousel]", (a) => a.length), 1)
    for (const n of [0, 1, 2, 1, 0, 2]) await choose(n, f)
    assert.equal(await f.$eval("main h1", (e) => e.textContent), "યોગી ગીતા")
    await f.evaluate(() => (localStorage.glass = "0"))
    await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true })
    const top = "figure[aria-hidden=false]"
    await p.goto(url + "/yogi-gita?deck=4&n=1")
    await p.waitForSelector(top)
    await p.tap(top + " [aria-pressed]")
    await wait(250)
    await p.goto(url + "/yogi-gita#saved")
    await p.waitForSelector("#cards .list")
    console.log("saved", await p.$eval("#cards .list", (e) => e.innerText.slice(0, 60)))
    await p.goto(url + "/yogi-gita")
    await p.waitForSelector("main input")
    await p.type("main input", "સ્વામી")
    await wait(200)
    console.log("search", await p.evaluate(() => document.body.innerText.slice(0, 145)))
    assert.ok(await p.$("main blockquote"))
    await p.tap('[aria-label="શોધ બંધ કરો"]')
    await wait(600) // the banner with the book switch comes back
    await choose(0, p)
    await p.waitForFunction(() => location.pathname === "/")
    await p.waitForSelector("main input")
    await p.type("main input", "ભગવાન")
    await wait(400)
    assert.ok(await p.$("main blockquote"))
    await choose(1, p)
    assert.equal(await p.$eval("main input", (e) => e.value), "")
    await choose(0, p)
    assert.equal(await p.$eval("main input", (e) => e.value), "ભગવાન")
    console.log("search restored")
    assert.deepEqual(errors, [])
    console.log("PASS")
  } finally {
    await b.close()
  }
})().then(() => process.exit(0)) // Chrome's crash reporter can hold our pipe open for minutes
