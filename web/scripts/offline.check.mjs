// Offline test, run before every deploy: `npm run test:offline` (needs a fresh `npm run build`; `npm run deploy` does both).
// Promise under test: once the app has loaded, it works — every screen, every button — with the network fully off.
//
// 1. The build: every file the app uses is on the offline worker's save list.
// 2. Real Chrome (headless): load once online, cut the network, then tap through the whole app as a phone and as a
//    computer — and check each tap did what it should. Then publish a "new version" and check it works offline too.
//
// Not tested, on purpose: the feedback form (sends to the server — needs the internet by design), "પૂરું વાંચો" /
// "પૂરું વચનામૃત" (open anirdesh.com — internet), the "new update" pill (appears only when online). The phone's own
// share sheet can't be driven by a test, so the test uses the app's no-share-sheet path (download / copy) instead.
//
// The npm script runs this through offline.parallel.mjs, which splits it into parts to save time.
//
// While working on one part: ONLY=satsang npm run test:offline (section names, comma-separated, any part of the name;
// the build checks and the first visit always run). Saved uses what an earlier section saved: it
// needs “A topic”, so ONLY="a topic,saved". A deploy needs the full run.
import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs"
import path from "node:path"
import { gunzipSync, gzipSync } from "node:zlib"
import puppeteer from "puppeteer-core"

const web = path.resolve(import.meta.dirname, "..")
const dist = process.env.OFFLINE_DIST || path.join(web, "dist")
const PORT = Number(process.env.OFFLINE_TEST_PORT || 4199)
const BASE = `http://localhost:${PORT}`
const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let wait = sleep // inside the browser run: ends as soon as the screen is quiet

// Every check runs even if an earlier one failed; the summary lists them all.
const failed = []
let passed = 0, skipped = 0
const ONLY = process.env.ONLY?.toLowerCase().split(",").map((x) => x.trim()).filter(Boolean)
const SKIP = process.env.SKIP?.split(",")
let selected = true
const section = (title) => {
  const has = (list) => list.some((o) => title.toLowerCase().includes(o))
  selected = /^(Build|First visit)/.test(title) || ((!ONLY || has(ONLY)) && !(SKIP && has(SKIP)))
  if (selected) console.log(`${title === "Build" ? "" : "\n"}${title} · ${Math.round(process.uptime())}s`)
}
async function check(name, fn) {
  if (!selected) return void skipped++
  const t = Date.now(), slow = () => (Date.now() - t > 3000 ? ` (${((Date.now() - t) / 1000).toFixed(1)}s)` : "")
  try { await fn(); passed++; console.log(`  ✓ ${name}${slow()}`) }
  catch (e) { failed.push(name); console.log(`  ✗ ${name}\n      ${String(e.message).split("\n")[0]}`) }
}

// ── 1. The build ───────────────────────────────────────────────────────────
section("Build")
assert.ok(existsSync(path.join(dist, "index.html")), "no dist/ — run `npm run build` first")
const swPath = path.join(dist, "sw.js")
const sw = readFileSync(swPath, "utf8")
const version = sw.match(/const VERSION = "([^"]+)"/)?.[1]
const precache = JSON.parse(sw.match(/const PRECACHE = (\[.*?\])\n/s)?.[1] ?? "[]")
await check("offline worker has this build's version and file list", () => {
  assert.ok(version && version !== "dev", "sw.js has no build version — the precache plugin didn't run")
  assert.ok(precache.includes("/"), "the app page itself isn't saved")
  for (const u of precache) if (u !== "/") assert.ok(existsSync(path.join(dist, u)), `listed but missing: ${u}`)
})
await check("compressed books match the original text", () => {
  for (const name of ["subtopics.json", "vato.json", "diksha.json", "brahmavidya.json"]) {
    const file = path.join(dist, name)
    assert.deepEqual(gunzipSync(readFileSync(file + ".bin")), readFileSync(file))
  }
})
await check("every file the app uses is saved for offline", () => {
  const walk = (d) => readdirSync(d).flatMap((f) => (statSync(path.join(d, f)).isDirectory() ? walk(path.join(d, f)) : [path.join(d, f)]))
  const used = new Set(["/subtopics.json", "/vato.json", "/diksha.json", "/brahmavidya.json", "/vach.json", "/manifest.webmanifest"])
  for (const f of walk(dist).filter((f) => /\.(html|js|css)$/.test(f) && !f.endsWith("sw.js")))
    for (const [, u] of readFileSync(f, "utf8").matchAll(/["'`(](\/(?:assets|img)\/[^"'`)?#\s]+)/g)) used.add(u) // minified JS uses backticks
  // Font subsets for scripts the app never shows are deliberately not saved (see vite.config.ts).
  const missing = [...used].filter((u) => !precache.includes(u) && !/-(cyrillic|vietnamese|greek)(-ext)?-wght/.test(u))
  assert.deepEqual(missing, [], "used by the app but not saved")
})

// ── 2. Real Chrome ─────────────────────────────────────────────────────────
const server = spawn(process.execPath, [path.join(web, "node_modules/vite/bin/vite.js"), "preview", "--outDir", dist, "--port", String(PORT), "--strictPort", "--bypass-lock"], { cwd: web, stdio: ["ignore", "pipe", "pipe"] })
let serverLog = ""
server.stdout.on("data", (d) => (serverLog += d)); server.stderr.on("data", (d) => (serverLog += d))
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--no-first-run"] })
const original = sw
// A stalled run fails instead of hanging (a full run takes under two minutes).
setTimeout(() => {
  console.log("\n✗ timed out after 5 minutes; still open:", process.getActiveResourcesInfo().join(", "))
  writeFileSync(swPath, original); server.kill(); browser.process()?.kill("SIGKILL"); process.exit(1)
}, 300_000).unref()
try {
  for (let i = 0; ; i++) {
    try { if (await (await fetch(BASE + "/sw.js")).text() === sw) break } catch { /* not up yet */ }
    assert.ok(i < 120, `preview server didn't start:\n${serverLog}`); await wait(250)
  }
  const ctx = await browser.createBrowserContext() // fresh profile: nothing saved yet, like a new user
  await ctx.overridePermissions(BASE, ["clipboard-read", "clipboard-write", "clipboard-sanitized-write", "notifications"])
  const errors = []

  // A page with the outside world recorded instead of performed: downloads (PDF, pictures), print, links to other apps.
  const open = async ({ phone }) => {
    const page = await ctx.newPage()
    page.on("pageerror", (e) => errors.push(e.message))
    if (phone) await page.setUserAgent(IPHONE)
    await page.setViewport(phone ? { width: 393, height: 852, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { width: 1280, height: 800 })
    await page.evaluateOnNewDocument(() => {
      window.__dl = []; window.__opened = []; window.__printed = 0
      const click = HTMLAnchorElement.prototype.click
      HTMLAnchorElement.prototype.click = function () {
        if (!this.download) return click.call(this)
        const name = this.download
        window.__dl.push(fetch(this.href).then((r) => r.arrayBuffer()).then((b) => ({ name, size: b.byteLength, head: [...new Uint8Array(b.slice(0, 5))] })))
      }
      // No share sheet in a test browser: the app's download / copy path runs instead.
      Object.defineProperty(navigator, "share", { value: undefined, configurable: true })
      Object.defineProperty(navigator, "canShare", { value: undefined, configurable: true })
      window.open = (u) => (window.__opened.push(String(u)), null)
      window.print = () => {
        window.__printed = document.getElementById("print-root")?.querySelectorAll("blockquote").length ?? 0
        setTimeout(() => dispatchEvent(new Event("afterprint")), 100)
      }
    })
    return page
  }

  // ── helpers, all on the current page ──
  let page
  // A pause lasts until nothing has changed for 160 ms (no DOM change, scroll or running animation), at most ms.
  // Longer pauses wait on things the screen doesn't show (files being made, menus closing on a timer): they stay fixed.
  wait = async (ms) => {
    if (ms <= 100 || ms > 1000) return sleep(ms)
    const start = Date.now()
    try {
      await page.evaluate((max) => new Promise((done) => {
        let last = performance.now()
        const began = last, touch = () => (last = performance.now())
        const seen = new MutationObserver(touch)
        seen.observe(document, { subtree: true, childList: true, attributes: true, characterData: true })
        addEventListener("scroll", touch, true)
        const tick = setInterval(() => {
          if (document.getAnimations().some((a) => a.playState === "running" && a.effect?.getComputedTiming().endTime !== Infinity)) touch()
          const now = performance.now()
          if (now - last < 160 && now - began < max) return
          clearInterval(tick); seen.disconnect(); removeEventListener("scroll", touch, true); done()
        }, 40)
      }), ms)
    } catch { await sleep(Math.max(0, ms - (Date.now() - start))) } // the page navigated meanwhile
  }
  const visible = (sel) => `${sel}`
  const click = (sel) => page.evaluate((s) => {
    const el = [...document.querySelectorAll(s)].find((e) => e.getClientRects().length && !e.closest("[aria-hidden=true]"))
    if (!el) throw new Error(`nothing visible matches ${s}`)
    el.click()
  }, sel)
  const clickText = (text, scope = "body") => page.evaluate((t, s) => {
    const el = [...document.querySelectorAll(`${s} button, ${s} a, ${s} [role=tab], ${s} [role=option]`)]
      .find((e) => e.textContent.trim().includes(t) && e.getClientRects().length && !e.closest("[aria-hidden=true]"))
    if (!el) throw new Error(`no visible button or link with “${t}”`)
    el.click()
  }, text, scope)
  const has = (text) => page.evaluate((t) => document.body.innerText.includes(t), text)
  const waitText = (text, ms = 5000) => page.waitForFunction((t) => document.body.innerText.includes(t), { timeout: ms }, text).catch(() => { throw new Error(`“${text}” never appeared`) })
  const hash = () => page.evaluate(() => decodeURIComponent(location.hash))
  const go = async (h) => { await page.evaluate((x) => (location.hash = x), h); await wait(700) }
  const count = (sel) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length).length, sel)
  const sheet = () => count("[data-slot=drawer-popup]")
  const SHEET = "[data-slot=drawer-popup]" // ⚙ settings and Home's "વધુ જુઓ" are bottom sheets
  const more = async () => { await go("#"); await clickText("વધુ જુઓ", "main"); await wait(800); assert.equal(await sheet(), 1, "“more” sheet didn't open") }
  const underHeading = (text) => page.evaluate((s, t) => [...document.querySelectorAll(`${s} h3`)].find((h) => h.textContent.includes(t)).nextElementSibling.querySelector("a").click(), SHEET, text)
  const dot = () => page.$$eval(".daycard button > span.rounded-full", (d) => d.findIndex((x) => x.classList.contains("bg-saffron"))) // active carousel dot, from 0
  const esc = async () => { await page.keyboard.press("Escape"); await wait(500) }
  const type = async (sel, text) => { await page.evaluate((s) => { const i = [...document.querySelectorAll(s)].find((e) => e.getClientRects().length); i.focus(); i.select?.() }, sel); await page.keyboard.type(text); await wait(500) }
  const TOP = "figure:not([aria-hidden=true])" // the deck's top card (the ones under it are aria-hidden)
  const deckNo = () => page.$eval('[aria-label="અમૃત બિંદુ પર જાઓ"] [aria-label]', (e) => Number(e.getAttribute("aria-label")))
  const downloads = () => page.evaluate(() => Promise.all(window.__dl))
  const dark = () => page.evaluate(() => document.documentElement.classList.contains("dark"))
  const textSize = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--qs"))
  const usable = async (where) => {
    await page.waitForFunction(() => document.querySelectorAll("main a, main button").length > 5, { timeout: 8000 }).catch(() => assert.fail(`${where}: the app didn't render`))
    assert.ok(await page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].some((f) => f.family.includes("Gujarati") && f.status === "loaded") }), "Gujarati font missing")
    const broken = await page.evaluate(async () => {
      await Promise.all([...document.images].map((i) => ((i.loading = "eager"), i.decode().catch(() => {}))))
      return [...document.images].filter((i) => !i.naturalWidth).map((i) => i.src)
    })
    assert.deepEqual(broken, [], "pictures not loading")
  }

  // ── First visit, online ──
  section("First visit (online)")
  page = await open({ phone: true })
  await page.goto(BASE, { waitUntil: "networkidle0" })
  await check("offline worker installed and every file saved", async () => {
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready
      for (let i = 0; !navigator.serviceWorker.controller && i < 40; i++) await new Promise((r) => setTimeout(r, 250))
    })
    assert.equal(await page.evaluate(async (v) => (await (await caches.open(`vq-${v}`)).keys()).length, version), precache.length)
  })

  await check("only compressed copies of the books are cached", async () => {
    const paths = await page.evaluate(async (v) => (await (await caches.open("vq-" + v)).keys()).map(r => new URL(r.url).pathname), version)
    for (const url of ["/subtopics.json", "/vato.json", "/diksha.json", "/brahmavidya.json"]) {
      assert.ok(paths.includes(url + ".bin"))
      assert.ok(!paths.includes(url))
    }
  })

  // ═════════════════════════ PHONE, OFFLINE ═════════════════════════
  await page.setOfflineMode(true)
  await page.reload({ waitUntil: "load" })

  section("Phone · Home (offline)")
  await check("app opens offline: text, Gujarati fonts, all pictures", () => usable("home"))
  await check("today's 5 carousel shows", async () => assert.ok(await has("આજનાં અમૃત બિંદુ")))
  await check("carousel dot 3 → moves to card 3", async () => {
    await click('.daycard button[aria-label="૩"]'); await wait(900)
    assert.equal(await dot(), 2, "dot 3 not active")
  })
  await check("“add to home screen” hint closes and stays closed", async () => {
    await more()
    assert.ok(await has("એપ તરીકે ઉમેરો"), "hint not shown on iPhone")
    await click('[aria-label="બંધ કરો · Close"]'); await wait(300)
    assert.ok(!(await has("એપ તરીકે ઉમેરો")))
    assert.equal(await page.evaluate(() => localStorage.getItem("installHint")), "1")
    await esc()
  })
  // ☀ opens a small menu: theme (and the Liquid glass switch). Flip the theme there, then flip it back.
  const flipTheme = async (trigger) => {
    const before = await dark()
    await click(trigger); await wait(500)
    await clickText(before ? "લાઇટ" : "ડાર્ક", SHEET); await wait(600)
    assert.notEqual(await dark(), before, "theme didn't change")
    await clickText(before ? "ડાર્ક" : "લાઇટ", SHEET); await wait(600)
    assert.equal(await dark(), before, "theme didn't change back")
    await esc()
  }
  await check("☀ menu switches light ↔ dark", () => flipTheme('main header [aria-label="સેટિંગ્સ · Settings"]'))
  await check("☀ menu: Liquid glass switch turns on and off", async () => {
    await click('main header [aria-label="સેટિંગ્સ · Settings"]'); await wait(500)
    const state = () => page.$eval(`${SHEET} [role=switch]:not([aria-label])`, (s) => s.getAttribute("aria-checked"))
    const a = await state()
    await click(`${SHEET} [role=switch]:not([aria-label])`); await wait(800); assert.notEqual(await state(), a, "switch didn't move")
    await click(`${SHEET} [role=switch]:not([aria-label])`); await wait(800); assert.equal(await state(), a, "switch didn't move back")
    await esc()
  })
  await check("search (Gujarati) shows matching quotes", async () => {
    await type("main input", "ભક્તિ")
    await waitText("અમૃત બિંદુ")
    assert.ok(await count("main figure") > 0, "no result cards")
  })
  await check("“show more” loads more results", async () => {
    if (!(await has("વધુ બતાવો"))) return // fewer than 50 results: nothing to load
    const before = await count("main figure")
    await clickText("વધુ બતાવો"); await wait(500)
    assert.ok(await count("main figure") > before)
  })
  await check("double-tap a result card → saved ♥", async () => {
    const fig = await page.$("main figure blockquote")
    await fig.click({ count: 1 }); await wait(80); await fig.click({ count: 1 }); await wait(400)
    assert.equal(await page.$eval("main figure [aria-pressed]", (b) => b.getAttribute("aria-pressed")), "true")
  })
  await check("✕ clears the search", async () => {
    await click('[aria-label="શોધ સાફ કરો · Clear"]'); await wait(500)
    assert.equal(await page.$eval("main input", (i) => i.value), "")
    assert.ok(await has("આજનાં અમૃત બિંદુ"))
  })
  await check("English search finds topics (“seva” → સેવા)", async () => {
    // By design English matches topic names (transliterated); quote text is searched in Gujarati.
    await type("main input", "seva"); const found = await has("સેવા")
    await click('[aria-label="શોધ સાફ કરો · Clear"]'); await wait(500)
    assert.ok(found)
  })
  await check("tapping a carousel card opens Today", async () => {
    await click('[aria-roledescription="carousel"] a:not([tabindex="-1"])'); await wait(900)
    assert.match(await hash(), /today|આજ/i); assert.ok(await count(TOP) > 0, "no deck")
  })
  await check("“continue reading” opens where you left off", async () => {
    await go("#"); await clickText("આગળ વાંચો"); await wait(900)
    assert.ok(await count(TOP) > 0)
  })
  await check("a suggested topic tile opens that topic", async () => {
    await more(); await underHeading("વિષયો"); await wait(900)
    assert.ok(await count(TOP) > 0)
  })
  await check("“all topics” opens Topics", async () => {
    await more(); await clickText("વિષયો જુઓ", SHEET); await wait(700)
    assert.match(await hash(), /topics/)
  })
  await check("a suggested Vachanamrut tile opens it", async () => {
    await more(); await underHeading("વચનામૃત"); await wait(900)
    assert.ok(await count(TOP) > 0)
  })
  await check("“all Vachanamrut” opens the list", async () => {
    await more(); await clickText("વચનામૃત જુઓ", SHEET); await wait(700)
    assert.match(await hash(), /vachanamrut/)
  })
  await check("About → “start reading” opens Topics", async () => {
    await more(); await clickText("વાંચવાનું શરૂ કરો", SHEET); await wait(700)
    assert.match(await hash(), /topics/)
  })
  await check("“send the app to friends” copies the link", async () => {
    await more(); await clickText("મિત્રોને એપ મોકલો", SHEET); await waitText("લિંક કૉપિ થઈ", 3000)
    await esc()
  })

  section("Phone · Topics page (offline)")
  await go("#a=topics")
  await check("all 65 topics listed", async () => assert.equal(await count("main section a"), 65))
  await check("topic search filters the list", async () => {
    await type("main input", "ભક્તિ"); const n = await count("main section a")
    assert.ok(n > 0 && n < 65, `${n} shown`)
    await click('[aria-label="શોધ સાફ કરો · Clear"]'); await wait(500)
  })
  await check("group tab jumps to its group", async () => {
    await page.evaluate(() => document.querySelectorAll("main [role=tab]")[2].click()); await wait(900)
    assert.equal(await page.$eval("main [role=tab][aria-selected=true]", (t) => [...t.parentElement.children].indexOf(t)), 2)
  })
  await check("☀ menu on Topics switches the theme", () => flipTheme('main [aria-label="સેટિંગ્સ · Settings"]'))

  section("Phone · A topic (offline)")
  const madeList = selected
  await page.evaluate(() => document.querySelector("main section a").click()); await wait(900)
  const topicHash = await hash()
  await check("topic opens as a card deck", async () => assert.ok(await count(TOP) > 0))
  await check("topic picker sheet: search, pick another topic", async () => {
    const before = await page.$eval('[aria-label="વિષય"]', (b) => b.textContent)
    await click('[aria-label="વિષય"]'); await wait(700)
    assert.equal(await sheet(), 1, "sheet didn't open")
    await type("[data-slot=drawer-popup] input", "સેવા"); assert.ok(await count("[data-slot=drawer-popup] button") >= 1)
    await page.evaluate(() => document.querySelector("[data-slot=drawer-popup] div.overflow-y-auto button").click()); await wait(900)
    assert.notEqual(await page.$eval('[aria-label="વિષય"]', (b) => b.textContent), before, "topic didn't change")
    await go(topicHash)
  })
  const picked = (sel) => page.$eval(sel, (b) => b.textContent)
  await check("sub-topic picker: pick one, then back to “all”", async () => {
    await click('[aria-label="પેટા વિષય"]'); await wait(700)
    await page.evaluate(() => document.querySelectorAll("[data-slot=drawer-popup] div.overflow-y-auto button")[1].click()); await wait(900)
    const chosen = await picked('[aria-label="પેટા વિષય"]')
    await click('[aria-label="પેટા વિષય"]'); await wait(700) // back to “all” first, so later checks get the full deck
    await clickText("બધા", "[data-slot=drawer-popup]"); await wait(900)
    assert.ok(!chosen.includes("બધા"), "sub-topic not chosen")
    assert.ok((await picked('[aria-label="પેટા વિષય"]')).includes("બધા"), "didn't go back to all")
  })
  await check("next ›  /  ‹ previous buttons", async () => {
    const a = await deckNo(); await click('[aria-label="આગલું અમૃત બિંદુ"]'); await wait(900)
    assert.equal(await deckNo(), a + 1, "next")
    await click('[aria-label="પાછલું અમૃત બિંદુ"]'); await wait(900)
    assert.equal(await deckNo(), a, "previous")
  })
  await check("swipe left = next, swipe right = previous", async () => {
    const swipe = async (from, to) => {
      const b = await (await page.$(`${TOP} blockquote`)).boundingBox()
      const y = b.y + b.height / 2
      await page.mouse.move(from, y); await page.mouse.down()
      for (let k = 1; k <= 8; k++) { await page.mouse.move(from + ((to - from) * k) / 8, y); await wait(16) }
      await page.mouse.up(); await wait(1000)
    }
    const a = await deckNo()
    await swipe(320, 60); assert.equal(await deckNo(), a + 1, "swipe left")
    await swipe(60, 320); assert.equal(await deckNo(), a, "swipe right")
  })
  await check("swipe up / down does NOT change the card", async () => {
    const b = await (await page.$(`${TOP} blockquote`)).boundingBox()
    const x = b.x + b.width / 2, a = await deckNo()
    for (const [from, to] of [[b.y + b.height - 20, b.y + 20], [b.y + 20, b.y + b.height - 20]]) {
      await page.mouse.move(x, from); await page.mouse.down()
      for (let k = 1; k <= 8; k++) { await page.mouse.move(x, from + ((to - from) * k) / 8); await wait(16) }
      await page.mouse.up(); await wait(900)
      assert.equal(await deckNo(), a, "a vertical swipe changed the card")
    }
  })
  await check("shuffle jumps to a different card", async () => {
    const a = await deckNo(); await click('[aria-label="કોઈ પણ એક · Random quote"]'); await wait(800)
    assert.notEqual(await deckNo(), a)
  })
  await check("“go to” sheet: tap card 3", async () => {
    await click('[aria-label="અમૃત બિંદુ પર જાઓ"]'); await wait(800)
    await page.evaluate(() => [...document.querySelectorAll("[data-slot=drawer-popup] button")].find((b) => b.querySelector("span")?.textContent === "3").click()); await wait(900)
    assert.equal(await deckNo(), 3)
  })
  await check("list button opens the same sheet", async () => {
    await click('[aria-label="બધાં અમૃત બિંદુઓની યાદી"]'); await wait(700)
    assert.equal(await sheet(), 1); await esc()
  })
  await check("double-tap the card → saved ♥", async () => {
    if ((await page.$eval(`${TOP} [aria-pressed]`, (b) => b.getAttribute("aria-pressed"))) === "true") await click(`${TOP} [aria-pressed]`)
    const b = await (await page.$(`${TOP} blockquote`)).boundingBox()
    await page.mouse.click(b.x + 40, b.y + 40); await wait(100); await page.mouse.click(b.x + 40, b.y + 40); await wait(500)
    assert.equal(await page.$eval(`${TOP} [aria-pressed]`, (b) => b.getAttribute("aria-pressed")), "true")
  })
  await check("♥ button removes and adds again", async () => {
    await click(`${TOP} [aria-pressed]`); await wait(300)
    assert.equal(await page.$eval(`${TOP} [aria-pressed]`, (b) => b.getAttribute("aria-pressed")), "false")
    await click(`${TOP} [aria-pressed]`); await wait(300)
    assert.equal(await page.$eval(`${TOP} [aria-pressed]`, (b) => b.getAttribute("aria-pressed")), "true")
  })
  await check("my lists: make “પરીક્ષા”, quote is in it, untick, tick", async () => {
    await click(`${TOP} [aria-label="યાદીમાં ઉમેરો"]`); await wait(600)
    await type("[data-slot=popover-content] input", "પરીક્ષા"); await page.keyboard.press("Enter"); await wait(500)
    const row = () => page.evaluate(() => [...document.querySelectorAll("[data-slot=popover-content] button[aria-pressed]")].find((b) => b.textContent.includes("પરીક્ષા"))?.getAttribute("aria-pressed"))
    assert.equal(await row(), "true", "new list doesn't hold the quote")
    await clickText("પરીક્ષા", "[data-slot=popover-content]"); await wait(300); assert.equal(await row(), "false")
    await clickText("પરીક્ષા", "[data-slot=popover-content]"); await wait(300); assert.equal(await row(), "true")
    await esc() // add the next quote too, so the list has two (its deck then has buttons and a reorder sheet)
    await click('[aria-label="આગલું અમૃત બિંદુ"]'); await wait(900)
    await click(`${TOP} [aria-label="યાદીમાં ઉમેરો"]`); await wait(600)
    if ((await row()) !== "true") await clickText("પરીક્ષા", "[data-slot=popover-content]")
    await wait(300); assert.equal(await row(), "true", "second quote not added")
  })
  await check("my lists: delete asks first — “no” keeps it, “delete” removes it", async () => {
    await type("[data-slot=popover-content] input", "કાઢવા"); await page.keyboard.press("Enter"); await wait(500)
    await click('[aria-label="“કાઢવા” યાદી કાઢી નાખો"]'); await wait(300)
    await clickText("ના", "[data-slot=popover-content]"); await wait(300)
    assert.ok(await page.evaluate(() => document.querySelector("[data-slot=popover-content]").textContent.includes("કાઢવા")), "“no” deleted it")
    await click('[aria-label="“કાઢવા” યાદી કાઢી નાખો"]'); await wait(300)
    await clickText("કાઢો", "[data-slot=popover-content]"); await wait(400)
    assert.ok(!(await page.evaluate(() => document.querySelector("[data-slot=popover-content]").textContent.includes("કાઢવા"))), "not deleted")
    await esc()
  })
  await check("share → Download makes a picture", async () => {
    await click(`${TOP} [aria-label="શેર કરો"]`); await wait(600)
    await clickText("ડાઉનલોડ", "[data-slot=popover-content]"); await wait(2500)
    const d = (await downloads()).filter((x) => x.name.endsWith(".jpg"))
    assert.ok(d.length, "no picture"); assert.deepEqual(d.at(-1).head.slice(0, 2), [0xff, 0xd8], "not a JPEG"); assert.ok(d.at(-1).size > 20_000, "picture too small")
  })
  await check("share → Copy makes the picture", async () => {
    await wait(1800) // the menu closes itself after the download message
    if (!(await count("[data-slot=popover-content]"))) { await click(`${TOP} [aria-label="શેર કરો"]`); await wait(600) }
    await clickText("કૉપિ", "[data-slot=popover-content]")
    await page.waitForFunction(() => /કૉપિ થયું|ડાઉનલોડ/.test(document.querySelector("[data-slot=popover-content] [aria-live]")?.textContent ?? ""), { timeout: 8000 })
  })
  for (const app of ["WhatsApp", "Telegram", "X"])
    await check(`share → ${app} makes the picture and opens ${app}`, async () => {
      if (!(await count("[data-slot=popover-content]"))) { await click(`${TOP} [aria-label="શેર કરો"]`); await wait(600) }
      const n = await page.evaluate(() => window.__opened.length)
      await clickText(app, "[data-slot=popover-content]"); await wait(2500)
      const opened = await page.evaluate(() => window.__opened)
      assert.equal(opened.length, n + 1, "app link not opened"); assert.match(opened.at(-1), /wa\.me|whatsapp|t\.me|telegram|x\.com|twitter/)
    })
  await esc()
  await check("PDF button makes a real PDF file", async () => {
    await click('[aria-label="PDF બનાવો · Save as PDF"]')
    await waitText("PDF તૈયાર", 60_000)
    const pdf = (await downloads()).filter((x) => x.name.endsWith(".pdf")).at(-1)
    assert.ok(pdf, "no PDF"); assert.equal(String.fromCharCode(...pdf.head), "%PDF-"); assert.ok(pdf.size > 50_000, `PDF only ${pdf.size} bytes`)
  })
  await check("⚙ settings: bigger / smaller text", async () => {
    await click('[aria-label="સેટિંગ્સ · Settings"]'); await wait(500)
    const a = await textSize()
    await click('[aria-label="મોટા અક્ષર · Larger"]'); await wait(200); assert.notEqual(await textSize(), a, "A+")
    await click('[aria-label="નાના અક્ષર · Smaller"]'); await wait(200); assert.equal(await textSize(), a, "A−")
  })
  await check("⚙ settings: light / dark theme", async () => {
    await clickText("લાઇટ", SHEET); await wait(600); assert.equal(await dark(), false)
    await clickText("ડાર્ક", SHEET); await wait(600); assert.equal(await dark(), true)
    await esc()
  })
  await check("⚙ daily reminder: iPhone in Safari is told to add to Home Screen first", async () => {
    await click('[aria-label="સેટિંગ્સ · Settings"]'); await wait(500)
    const text = await page.$eval(SHEET, (p) => p.textContent)
    await esc()
    assert.ok(text.includes("રોજ સવારે રિમાઇન્ડર") && text.includes("Add to Home Screen"), "reminder note missing")
  })

  section("Phone · Vachanamrut (offline)")
  await go("#a=vachanamrut")
  await check("Vachanamrut list shows", async () => assert.ok(await count("main section a") > 200))
  await check("search “લોયા ૬” finds it", async () => {
    await type("main input", "લોયા ૬"); const n = await count("main section a")
    assert.ok(n >= 1 && n <= 3, `${n} rows`)
    await click('[aria-label="શોધ સાફ કરો · Clear"]'); await wait(500)
  })
  await check("section tab jumps to its section", async () => {
    await page.evaluate(() => document.querySelectorAll("main [role=tab]")[3].click()); await wait(900)
    assert.equal(await page.$eval("main [role=tab][aria-selected=true]", (t) => [...t.parentElement.children].indexOf(t)), 3)
  })
  await check("♥ a Vachanamrut → “saved Vachanamrut” section", async () => {
    await click('main [aria-label="વચનામૃત સાચવો"]'); await wait(500)
    assert.ok(await has("સાચવેલાં વચનામૃત"))
  })
  await check("open a Vachanamrut, its topic picker, then ‹ back", async () => {
    await page.evaluate(() => document.querySelector("main section div[id^=v] a").click()); await wait(900)
    assert.ok(await count(TOP) > 0, "deck")
    if (await count('[aria-label="વિષય"]')) { await click('[aria-label="વિષય"]'); await wait(600); assert.equal(await sheet(), 1); await esc() }
    await click('[aria-label="પાછા જાઓ"]'); await wait(800)
    assert.match(await hash(), /vachanamrut/)
  })

  section("Phone · Saved (offline)")
  await go("#a=saved")
  await check("Saved shows your ♥ quotes", async () => assert.ok(await count(TOP) > 0))
  await check("pick the “પરીક્ષા” list", async () => {
    await click('[aria-label="યાદી"]'); await wait(600)
    await clickText("પરીક્ષા", "[data-slot=drawer-popup]"); await wait(900)
    assert.match(await hash(), /પરીક્ષા/)
  })
  await check("your list's “go to” sheet has drag handles to reorder", async () => {
    await click('[aria-label="અમૃત બિંદુ પર જાઓ"]'); await wait(700)
    assert.ok(await count('[aria-label="ખેંચીને ક્રમ બદલો"]') >= 1); await esc()
  })

  section("Phone · Satsang Diksha (offline)")
  const chooseBook = async (name) => {
    await go("#"); await click('main header [aria-label^="ગ્રંથ બદલો"]'); await wait(700)
    await clickText(name, SHEET); await wait(1500)
  }
  await check("chooser → Satsang Diksha, Today shows the shlok", async () => {
    await chooseBook("સત્સંગ દીક્ષા"); await waitText("આજના શ્લોક"); await usable("Satsang Diksha home")
    assert.ok(await count(".daycard .shlok") > 0, "no shlok on the Today card")
  })
  await check("all 39 topics listed", async () => { await go("#a=topics&b=sd"); assert.equal(await count("main section a"), 39) })
  await check("all 275 shlok cards listed", async () => { await go("#a=vachanamrut&b=sd"); assert.equal(await count("main section a"), 275) })
  await check("search by number “112” finds the combined card ૧૧૧–૧૧૪", async () => {
    await type("main input", "112")
    assert.equal(await count("main section a"), 1)
    assert.ok(await has("૧૧૧–૧૧૪"))
  })
  await check("combined card shows all four verses above one meaning", async () => {
    await page.evaluate(() => document.querySelector("main section a").click()); await wait(1200)
    assert.equal(await count(`${TOP} .shlok > span`), 8)
    assert.equal(await count(`${TOP} .meaning`), 1)
  })
  await check("shlok title dropdown lists the seven groups and switches", async () => {
    await click('[aria-label="શ્લોક"]'); await wait(700)
    assert.equal(await count(`${SHEET} div.overflow-y-auto button`), 7)
    await clickText("૧–૫૦", SHEET); await wait(1000)
    assert.match(await hash(), /p30001/)
  })
  await check("share → Download makes a picture", async () => {
    const n = (await downloads()).length
    await click(`${TOP} [aria-label="શેર કરો"]`); await wait(600)
    await clickText("ડાઉનલોડ", "[data-slot=popover-content]"); await wait(2500)
    const d = (await downloads()).slice(n).at(-1)
    assert.ok(d, "no picture"); assert.deepEqual(d.head.slice(0, 2), [0xff, 0xd8], "not a JPEG"); assert.ok(d.size > 20_000)
    await esc()
  })
  await check("chooser → back to Vachanamrut", async () => { await chooseBook("વચનામૃત"); await waitText("આજનાં અમૃત બિંદુ") })

  section("Phone · Tab bar (offline)")
  for (const [label, want] of [["હોમ", /^#?$/], ["વિષયો", /./], ["વચનામૃત", /vachanamrut/], ["સાચવેલાં", /saved/]])
    await check(`tab “${label}”`, async () => {
      await page.evaluate((l) => [...document.querySelectorAll("nav a")].find((a) => a.textContent.includes(l)).click(), label); await wait(800)
      assert.match(await hash(), want)
    })
  await check("cold start straight into a shared link", async () => {
    await page.goto(`${BASE}/?from=share#a=vachanamrut`, { waitUntil: "load" }); await usable("deep link")
  })
  await page.close()

  // ═════════════════════════ COMPUTER, OFFLINE ═════════════════════════
  section("Computer (offline)")
  page = await open({ phone: false })
  await page.setOfflineMode(true)
  await page.goto(BASE, { waitUntil: "load" })
  if (!madeList) { // “A topic” makes this list; when it runs in another part, put it there directly
    await page.evaluate(() => localStorage.setItem("lists", JSON.stringify([{ name: "પરીક્ષા", items: [] }])))
    await page.reload({ waitUntil: "load" })
  }
  await check("app opens offline on a computer", () => usable("desktop home"))
  await check("carousel ‹ › arrows", async () => {
    const a = await dot(); await click('.daycard [aria-label="આગલું"]'); await wait(900)
    assert.notEqual(await dot(), a, "›"); await click('.daycard [aria-label="પાછલું"]'); await wait(900); assert.equal(await dot(), a, "‹")
  })
  await check("sidebar search filters topics", async () => {
    await type("aside input", "સેવા"); assert.ok(await count("aside nav a") >= 1)
    await click('aside [aria-label="શોધ સાફ કરો · Clear"]'); await wait(500)
  })
  for (const [label, want] of [["વચનામૃત", /vachanamrut/], ["આજનાં અમૃત બિંદુ", /today|આજ/i], ["સાચવેલાં", /saved/], ["પરીક્ષા", /પરીક્ષા/]])
    await check(`sidebar link “${label}”`, async () => { await clickText(label, "aside nav"); await wait(800); assert.match(await hash(), want) })
  await check("sidebar topic opens the reading page", async () => {
    await page.evaluate(() => [...document.querySelectorAll("aside nav a")].at(-1).click()); await wait(900)
    assert.ok(await count("main figure") > 0)
  })
  await check("sub-topic dropdown: search and pick", async () => {
    await click('main [aria-label="પેટા વિષય"]'); await wait(600)
    await type("[data-slot=combobox-content] input", "ભ"); assert.ok(await count("[data-slot=combobox-item]") >= 1, "search found nothing")
    await page.evaluate(() => document.querySelectorAll("[data-slot=combobox-item]")[0].click()); await wait(900)
    assert.ok(!(await picked('main [aria-label="પેટા વિષય"]')).includes("બધા"), "sub-topic not chosen")
  })
  await check("next sub-topic link", async () => {
    if (!(await has("આગલો"))) return
    const h = await hash(); await clickText("આગલો"); await wait(900); assert.notEqual(await hash(), h)
  })
  await check("“on this page” side links", async () => {
    if (!(await count("main aside a"))) return
    const h = await hash(); await page.evaluate(() => [...document.querySelectorAll("main aside a")].at(-1).click()); await wait(900)
    assert.notEqual(await hash(), h)
  })
  await check("PDF button prints all the quotes", async () => {
    await click('[aria-label="PDF બનાવો · Save as PDF"]'); await waitText("PDF તૈયાર", 15_000)
    assert.ok(await page.evaluate(() => window.__printed) > 0, "print layout had no quotes")
  })
  await check("share → Copy on a computer", async () => {
    await click('main figure [aria-label="શેર કરો"]'); await wait(600)
    await clickText("કૉપિ", "[data-slot=popover-content]")
    await page.waitForFunction(() => /કૉપિ થયું|ડાઉનલોડ/.test(document.querySelector("[data-slot=popover-content] [aria-live]")?.textContent ?? ""), { timeout: 8000 })
    await esc()
  })
  await check("double-click a card → saved ♥", async () => {
    const fig = await page.$("main figure:nth-of-type(2) blockquote") ?? await page.$("main figure blockquote")
    const card = await fig.evaluateHandle((b) => b.closest("figure"))
    if ((await card.$eval("[aria-pressed]", (b) => b.getAttribute("aria-pressed"))) === "true") await (await card.$("[aria-pressed]")).click()
    await fig.click({ count: 2 }); await wait(500)
    assert.equal(await card.$eval("[aria-pressed]", (b) => b.getAttribute("aria-pressed")), "true")
  })
  await check("sidebar ⚙ settings: text size", async () => {
    await click('aside [aria-label="સેટિંગ્સ · Settings"]'); await wait(500)
    const a = await textSize(); await click('[aria-label="મોટા અક્ષર · Larger"]'); await wait(200)
    assert.notEqual(await textSize(), a); await click('[aria-label="નાના અક્ષર · Smaller"]'); await esc()
  })
  await check("fold sidebar → icon rail → its buttons → unfold", async () => {
    await click('[aria-label="મેનુ નાનું કરો · Collapse sidebar"]'); await wait(500)
    await click('nav[aria-label="મેનુ · Menu"] a[aria-label="વચનામૃત"]'); await wait(700); assert.match(await hash(), /vachanamrut/, "rail link")
    await click('[aria-label="શોધો · Search"]'); await wait(600)
    assert.ok(await page.evaluate(() => document.activeElement?.matches("aside input")), "rail search didn't open the search box")
    if (!(await count('[aria-label="મેનુ નાનું કરો · Collapse sidebar"]'))) await click('[aria-label="મેનુ ખોલો · Expand sidebar"]')
  })
  await check("app name goes Home", async () => { await click('aside a[aria-label="હોમ · Home"]'); await wait(700); assert.match(await hash(), /^#?$/) })
  await check("daily reminder card: “Turn on” with no internet says so, nothing breaks", async () => {
    await more(); await clickText("ચાલુ કરો · Turn on", SHEET); await wait(800)
    assert.match(await page.$eval(`${SHEET} p[aria-live]`, (n) => n.textContent), /ઇન્ટરનેટ/)
    await click('[aria-label="પછી · Not now"]'); await wait(300)
    assert.ok(!(await has("ચાલુ કરો · Turn on")), "card didn't close")
    await esc()
  })
  await check("⚙ daily reminder switch is there and off", async () => {
    await click('aside [aria-label="સેટિંગ્સ · Settings"]'); await wait(500)
    assert.equal(await page.$eval('[role=switch][aria-label*="Daily reminder"]', (s) => s.getAttribute("aria-checked")), "false")
    await esc()
  })

  section("Brahmavidya handwriting (book never opened online)")
  // setOfflineMode cuts only the page; the offline worker is cut here too, as on a phone with no internet.
  const cutAll = async (offline) => {
    await page.setOfflineMode(offline)
    const cdp = await (await browser.waitForTarget((t) => t.type() === "service_worker")).createCDPSession()
    await cdp.send("Network.enable")
    await cdp.send("Network.clearBrowserCache")
    await cdp.send("Network.emulateNetworkConditions", { offline, latency: 0, downloadThroughput: -1, uploadThroughput: -1 })
    return cdp // the cut lasts as long as this session
  }
  let cut
  const inkSaved = () => page.evaluate(async () => (await (await caches.open("ink-1")).keys()).map((r) => +r.url.match(/(\d+)\.webp/)[1]))
  await check("opening the app on another book saves all the handwriting, today's lessons first", async () => {
    const rows = JSON.parse(readFileSync(path.join(dist, "brahmavidya.json"), "utf8"))
    await page.setOfflineMode(false)
    await page.evaluate(async () => { await caches.delete("ink-1"); localStorage.book = localStorage.activeBook = "vach" })
    await page.goto("about:blank"); await page.goto(BASE + "/", { waitUntil: "load" })
    await page.waitForFunction(async (n) => (await (await caches.open("ink-1")).keys()).length === n, { timeout: 60000, polling: 300 }, rows.length)
    const saved = await inkSaved(), d = new Date(), n = d.getMonth() === 11 ? d.getDate() - 15 : d.getMonth() === 0 ? d.getDate() + 16 : 0
    if (n >= 1 && n <= 30) { // in Dhanurmas "today" is this day's lesson of every year
      const today = rows.filter((r) => r.n === n).length
      assert.ok(saved.slice(0, today).every((v) => v % 100 === n), `first saved: ${saved.slice(0, today)}`)
    }
  })
  await check("then offline: every lesson's handwriting opens, and a card shows it", async () => {
    cut = await cutAll(true)
    await page.goto("about:blank"); await page.goto(BASE + "/#a=today&b=bv", { waitUntil: "load" })
    await page.waitForSelector("figure .ink", { timeout: 8000 })
    const bad = await page.evaluate(async () => {
      const rows = await (await fetch("/brahmavidya.json")).json(), bad = []
      for (const r of rows) {
        const src = `/brahmavidya/${40000 + (r.y - 2016) * 100 + r.n}.webp`, img = Object.assign(new Image(), { src })
        await img.decode().catch(() => {})
        if (!img.naturalWidth || Math.abs(img.naturalWidth / img.naturalHeight / (r.w / r.h) - 1) > 0.02) bad.push(src)
      }
      return bad
    })
    assert.deepEqual(bad, [])
  })
  await check("offline and not saved: a line says so, no empty space", async () => {
    const seen = errors.length
    await assert.rejects(page.evaluate(() => fetch("/brahmavidya/40001.webp?probe").then((r) => r.text())), "the network isn't really off")
    await page.evaluate(() => caches.delete("ink-1"))
    await page.goto("about:blank"); await page.goto(BASE + "/#a=today&b=bv", { waitUntil: "load" })
    await page.waitForSelector("figure .ink-lost", { timeout: 8000 })
    if (process.env.SHOT) { await wait(700); await page.screenshot({ path: process.env.SHOT }) }
    const typed = JSON.parse(readFileSync(path.join(dist, "brahmavidya.json"), "utf8")).map((r) => r.text.split("\n")[0])
    const card = await page.$eval("figure:has(.ink-lost)", (f) => f.textContent)
    assert.ok(typed.some((x) => card.includes(x)), "typed text missing")
    errors.length = seen // the missing pictures were the point of this check
  })
  await cut?.detach()
  if (selected) await page.evaluate(async () => { await caches.delete("ink-1"); localStorage.book = localStorage.activeBook = "vach" })

  // ═════════════════════════ UPDATE ═════════════════════════
  section("Update")
  await page.setOfflineMode(false)
  const next = `test${Date.now().toString(36)}`
  if (selected) writeFileSync(swPath, original.replace(`const VERSION = "${version}"`, `const VERSION = "${next}"`)) // a new deploy
  // While a release spreads, a server can still answer 200 with the app's page for a new file, or with the old page or old data.
  const css = precache.find((u) => /index-.*\.css$/.test(u))
  for (const [what, u, wrong] of [["page instead of styles", css, () => readFileSync(path.join(dist, "index.html"))], ["old page", "/index.html", (b) => b + "<!-- old -->"], ["old book", "/vato.json.bin", () => gzipSync("{}")]])
    await check(`half-spread release (${what}): refused, the old version stays whole`, async () => {
      const file = path.join(dist, u), right = readFileSync(file)
      try {
        writeFileSync(file, wrong(right))
        const state = await page.evaluate(async () => {
          const reg = await navigator.serviceWorker.getRegistration()
          const ended = new Promise((r) => reg.addEventListener("updatefound", () => { const w = reg.installing; w.addEventListener("statechange", () => /activated|redundant/.test(w.state) && r(w.state)) }, { once: true }))
          reg.update().catch(() => {}) // rejects when the install fails
          return Promise.race([ended, new Promise((r) => setTimeout(r, 15000, "no answer"))])
        })
        assert.equal(state, "redundant")
        assert.equal(await page.evaluate(async (k) => (await (await caches.open(k)).keys()).length, `vq-${version}`), precache.length)
        await page.setOfflineMode(true); await page.reload({ waitUntil: "load" }); await usable("after a refused update")
      } finally { writeFileSync(file, right); await page.setOfflineMode(false) }
    })
  await check("new version saved completely, then takes over; old one removed", async () => {
    const reloaded = page.waitForNavigation({ timeout: 20000 })
    await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r.update()))
    await reloaded // main.tsx reloads once the new version is fully saved and active
    assert.deepEqual((await page.evaluate(() => caches.keys())).filter((k) => k !== "ink-1"), [`vq-${next}`]) // ink-1: the handwriting outlives updates
    assert.equal(await page.evaluate(async (k) => (await (await caches.open(k)).keys()).length, `vq-${next}`), precache.length)
  })
  await check("works offline after the update", async () => {
    await page.setOfflineMode(true); await page.reload({ waitUntil: "load" }); await usable("after update")
  })

  selected = true // every part reports its own errors
  await check("no JavaScript errors anywhere", () => assert.deepEqual(errors, []))
} finally {
  writeFileSync(swPath, original)
  await browser.close()
  server.kill()
}

console.log(`\n${Math.round(process.uptime())}s: ${passed} passed, ${failed.length} failed${ONLY ? `, ${skipped} skipped (ONLY=${ONLY})` : ""}`)
if (failed.length) { console.log(`\nOffline NOT OK ❌ — fix before deploying:\n${failed.map((f) => `  · ${f}`).join("\n")}`) }
else console.log(ONLY || SKIP ? "Selected sections OK — run the full test before deploying." : "Offline OK ✅")
// Exit now: Chrome's crash reporter can outlive Chrome and hold our pipe open, which kept this process waiting for minutes.
process.stdout.write("", () => process.exit(failed.length ? 1 : 0))
