// Run against a local production preview. Intercept native sharing to avoid sending anything.
import assert from "node:assert/strict"
import fs from "node:fs"
import pp from "puppeteer-core"
import { quoteCode } from "../src/lib/quoteLinks.ts"
const root = process.env.APP_URL || "http://127.0.0.1:4270/"
const { vato } = JSON.parse(fs.readFileSync("public/vato.json"))
const browser = await pp.launch({ channel: "chrome" })
try {
  const page = await browser.newPage()
  page.setDefaultTimeout(15000)
  await page.setViewport({ width: 393, height: 852, isMobile: true, hasTouch: true })
  await page.evaluateOnNewDocument(() => {
    Object.defineProperty(navigator, "canShare", { value: () => true })
    Object.defineProperty(navigator, "share", {
      value: async ({ files, text }) => {
        window.captured = { files, text }
      },
    })
  })
  await page.goto(root)
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await page.setOfflineMode(true)
  const longest = vato.reduce((a, b) => (a.text.length > b.text.length ? a : b))
  for (const vat of [...[101, 29, 4, 5].map((n) => vato.find((v) => v.p === 1 && v.no === n)), longest]) {
    const quote = { text: vat.text, vachno: 10000 + vat.p * 1000 + vat.no }
    const code = quoteCode(quote)
    await page.goto(root + "#a=" + code + "&b=sv")
    await page.reload()
    const sel = 'figure[aria-hidden=false] button[aria-label="શેર કરો"]'
    await page.waitForSelector(sel)
    await page.click(sel)
    await page.waitForSelector("[data-slot=popover-content] button")
    await page.click("[data-slot=popover-content] button")
    await page.waitForFunction(() => window.captured)
    const { text, images } = await page.evaluate(async () => {
      const { files, text } = window.captured
      const images = []
      for (const f of files) {
        const im = await createImageBitmap(f)
        images.push({ name: f.name, width: im.width, height: im.height })
        im.close()
      }
      return { text, images }
    })
    assert.ok(text.includes(code) && text.includes("b=sv"), text)
    assert.ok(images.length)
    for (const [i, img] of images.entries()) {
      assert.equal(img.width, 1080)
      assert.ok(img.height <= 1920)
      assert.equal(img.name, "swamini-vato-" + quote.vachno + (images.length > 1 ? "-" + (i + 1) : "") + ".jpg")
    }
    if (vat === longest) assert.ok(images.length > 10)
    else if (vat.no === 5) {
      assert.equal(images.length, 2)
      assert.ok(images[1].height < images[0].height)
    } else
      assert.deepEqual(
        images.map((i) => i.height),
        [{ 101: 1350, 29: 1620, 4: 1920 }[vat.no]],
      )
    if (process.env.EXPORT_DIR) {
      for (const [i, img] of images.entries()) {
        const data = await page.evaluate(
          (i) =>
            new Promise((resolve) => {
              const r = new FileReader()
              r.onload = () => resolve(r.result.split(",")[1])
              r.readAsDataURL(window.captured.files[i])
            }),
          i,
        )
        fs.writeFileSync(process.env.EXPORT_DIR + "/" + img.name, Buffer.from(data, "base64"))
      }
    }
    console.log(vat.p, vat.no, images.length, images.at(-1).height)
  }
} finally {
  await browser.close()
}
