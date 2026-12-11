// End-to-end check of the daily reminder, on this computer, with real push (Google's push service).
// Needs internet and two local servers (see README "Daily reminder"):
//   web/:         npx wrangler pages dev dist --port 8788           (the app + /api/push, local test database)
//   push-worker/: npx wrangler dev --test-scheduled --port 8787 --persist-to ../web/.wrangler/state
// Then: node scripts/push.check.mjs
// Opens a visible Chrome window (headless Chrome can't receive real pushes), turns the reminder on from the Home card,
// sends "today's" reminder through the sender, checks it arrives with today's first amrut bindu, then turns it off.
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import puppeteer from "puppeteer-core"

const APP = "http://localhost:8788"
const SENDER = "http://localhost:8787"
const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
const KEY = readFileSync(new URL("../../push-worker/.dev.vars", import.meta.url), "utf8").match(/^SEND_KEY=(.+)$/m)?.[1]
assert.ok(KEY, "push-worker/.dev.vars has no SEND_KEY")
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const step = (s) => console.log(`  ✓ ${s}`)

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: false, args: ["--no-first-run", "--window-size=500,900"],
  ignoreDefaultArgs: ["--disable-background-networking"], // Chrome reaches its push service through background networking
})
try {
  // The default window of a fresh temporary profile: private-style contexts block push ("permission denied").
  const ctx = browser.defaultBrowserContext()
  await ctx.overridePermissions(APP, ["notifications"]) // stands in for tapping "Allow"
  const page = await ctx.newPage()
  const log = [] // shown if something fails
  page.on("response", (r) => r.url().includes("/api/push") && log.push(`${r.request().method()} /api/push → ${r.status()}`))
  page.on("requestfailed", (r) => log.push(`failed ${r.url()}: ${r.failure()?.errorText}`))
  page.on("pageerror", (e) => log.push(`page error: ${e.message}`))
  page.on("console", (m) => m.type() === "error" && log.push(`console: ${m.text()}`))
  process.on("exit", (code) => code && log.length && console.log(`\nBrowser log:\n  ${log.join("\n  ")}`))
  await page.goto(APP, { waitUntil: "networkidle0" })
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    for (let i = 0; !navigator.serviceWorker.controller && i < 40; i++) await new Promise((r) => setTimeout(r, 250))
  })

  console.log("Turn on")
  await page.waitForFunction(() => document.body.innerText.includes("ચાલુ કરો · Turn on"), { timeout: 8000 })
  step("Home shows the reminder card")
  await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.textContent.includes("ચાલુ કરો · Turn on")).click())
  // the button reads "ચાલુ થાય છે…" while busy; done = the whole card is gone
  await page.waitForFunction(() => !document.body.innerText.includes("રોજ સવારે ૯ વાગ્યે અમૃત બિંદુ") || document.querySelector("main [aria-live]")?.textContent, { timeout: 60000 })
  const note = await page.evaluate(() => document.querySelector("main [aria-live]")?.textContent)
  assert.ok(!note, `card didn't turn on: ${note}`)
  assert.ok(await page.evaluate(async () => !!(await (await navigator.serviceWorker.ready).pushManager.getSubscription())), "no subscription")
  step("tapped “Turn on” → subscribed, card gone")
  const firstToday = await page.evaluate(() => document.querySelector('[aria-roledescription="carousel"] a:not([tabindex="-1"]) blockquote')?.textContent.trim())

  console.log("Send (as at 9 AM)")
  const sent = await (await fetch(`${SENDER}/send?key=${KEY}`)).json()
  assert.ok(sent.sent >= 1, `sender didn't send: ${JSON.stringify(sent)}`)
  step(`sender: ${sent.sent} sent, ${sent.failed} failed, ${sent.removed} removed (${sent.day})`)
  let shown = []
  for (let i = 0; i < 40 && !shown.length; i++) {
    await wait(500)
    shown = await page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => ({ title: n.title, body: n.body, url: n.data?.url })))
  }
  assert.equal(shown.length, 1, "no notification arrived")
  assert.equal(shown[0].title, "આજનું અમૃત બિંદુ 🌅")
  const [where, quote = ""] = shown[0].body.split("\n") // line 1: "વચનામૃત ગઢડા … ૨૭ · topic"; then the quote
  assert.match(where, /^વચનામૃત .+ · .+/, `first line isn't “વચનામૃત <name> · <topic>”: ${where}`)
  assert.ok(firstToday?.replace(/\s+/g, " ").startsWith(quote.replace(/…$/, "").replace(/\s+/g, " ").slice(0, 60)), `not today's first quote:\n  notification: ${quote.slice(0, 60)}\n  today's 1st:  ${firstToday?.slice(0, 60)}`)
  assert.match(shown[0].url, /#a=today$/)
  step(`notification arrived: “${shown[0].title}” — today's first amrut bindu, opens Today`)

  console.log("Turn off")
  await page.evaluate(() => [...document.querySelectorAll('[aria-label="સેટિંગ્સ · Settings"]')].find((b) => b.getClientRects().length).click())
  await wait(500)
  await page.click('[role=switch][aria-label*="Daily reminder"]')
  await page.waitForFunction(() => document.querySelector('[role=switch][aria-label*="Daily reminder"]')?.getAttribute("aria-checked") === "false", { timeout: 8000 })
  assert.ok(await page.evaluate(async () => !(await (await navigator.serviceWorker.ready).pushManager.getSubscription())), "still subscribed")
  const after = await (await fetch(`${SENDER}/send?key=${KEY}`)).json() // other test browsers may be in the list too
  assert.equal(after.of, sent.of - 1, "server still has this browser's subscription after turning off")
  step("⚙ switch off → unsubscribed, server forgot it")
  console.log("\nReminder OK ✅")
} finally {
  await browser.close()
}
