// Run against Vite or a Pages deployment. Tests use isolated browser storage.
import assert from "node:assert/strict"
import puppeteer from "puppeteer-core"
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
})
try {
  const page = await browser.newPage()
  const errors = []
  page.on("pageerror", (error) => errors.push(error))
  await page.setViewport({ width: 390, height: 844, isMobile: true })
  await page.evaluateOnNewDocument(() => {
    const RealDate = Date
    window.Date = class extends RealDate {
      constructor(...args) {
        if (args.length) super(...args)
        else super(2027, 0, 5, 10)
      }
    }
  })
  page.setDefaultTimeout(20000)
  const modal = '[role="dialog"][aria-label="નિત્ય નિયમ"]'
  const top = modal + " figure[aria-hidden=false]"
  async function open() {
    await page.waitForSelector("main section button")
    await page.waitForFunction(() =>
      [...document.querySelectorAll("main section button")].some((b) => b.textContent.includes("ગઢડા પ્રથમ ૭૭")),
    )
    await page.evaluate(() =>
      [...document.querySelectorAll("main section button")].find((b) => b.textContent.includes("ગઢડા પ્રથમ ૭૭")).click(),
    )
    await page.waitForSelector(modal)
  }
  await page.goto(process.argv[2] ?? "http://localhost:5173/")
  await page.waitForFunction(() => Object.keys(localStorage).filter((k) => k.startsWith("niyam:2027")).length === 4)
  await open()
  assert.equal(await page.$$eval(modal + " p", (ps) => ps.filter((p) => getComputedStyle(p).textIndent !== "0px" && getComputedStyle(p).textAlign === "justify").length), 3)
  await page.evaluate(() =>
    [...document.querySelectorAll("button")].find((b) => b.textContent === "આજનું વાંચન પૂર્ણ કર્યું").click(),
  )
  await page.reload()
  await page.waitForSelector("main h1")
  await page.setOfflineMode(true)
  await open()
  assert.ok(await page.$eval(modal, (el) => el.innerText.includes("આજે વાંચ્યું")))
  await page.click(modal + " button[aria-pressed=false]")
  await page.waitForSelector(top)
  const first = await page.$eval(top + " blockquote", (q) => q.textContent)
  for (const n of ["૧", "૨"]) {
    await page.click(top + " [data-read-control]")
    await page.waitForSelector(top + ' [data-read-control][aria-label*="' + n + ' વાર"]')
    await page.waitForFunction((s, t) => document.querySelector(s + " blockquote")?.textContent !== t, {}, top, first)
    await page.click(modal + ' button[aria-label="પાછલું અમૃત બિંદુ"]')
    await page.waitForFunction((s, t) => document.querySelector(s + " blockquote")?.textContent === t, {}, top, first)
  }
  await page.click(modal + ' button[aria-label="બંધ કરો"]')
  await page.evaluate(() => {
    for (const k of Object.keys(localStorage)) if (k.startsWith("niyam:2027")) localStorage.removeItem(k)
  })
  await page.setOfflineMode(false)
  await page.setBypassServiceWorker(true)
  await page.setRequestInterception(true)
  page.on("request", (req) => (req.url().includes("/niyam/") ? req.abort() : req.continue()))
  await page.reload()
  await open()
  await page.waitForSelector(top + " blockquote")
  assert.deepEqual(errors, [])
  console.log(
    "Passed monthly download, paragraph layout, local completion, offline reading, repeated read and missing-text fallback.",
  )
} finally {
  await browser.close()
}
