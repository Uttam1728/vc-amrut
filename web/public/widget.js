// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: orange; icon-glyph: book-open;

// વચનામૃત અમૃત બિંદુ — iPhone widget (Scriptable).
// Shows the same 5 amrut bindu as the app's Today tab, in the Saffron style.
//
// Setup (also at https://vachanamrut-amrutbindu.pages.dev/widget.html)
//   1. Install "Scriptable" (free) from the App Store.
//   2. Scriptable → + → paste this whole file → name it "Vachanamrut".
//   3. Home screen: long-press → + → Scriptable → pick a size → Add.
//      Long-press the widget → Edit Widget → Script: Vachanamrut.
//   Parameter (optional, same Edit Widget screen):
//      empty     rotate through today's 5 during the day
//      1 … 5     always show that one (stack 5 copies = swipe through all)
//      streak    small widget showing only the daily streak
//   Lock screen: customise lock screen → add widget → Scriptable → same steps.
//   StandBy: add the small widgets to the home screen; StandBy picks them up.
//
// Tapping the widget counts as "read today" (the streak) and opens that card in the app.

const VERSION = 4// bump on every change; shown in the error text so we know which copy is on the phone
const SITE = "https://vachanamrut-amrutbindu.pages.dev"
const TODAY_COUNT = 5
const gu = (n) => String(n).replace(/\d/g, (d) => "૦૧૨૩૪૫૬૭૮૯"[d])

// ── Picking — must match web/src/App.tsx (sortAZ, unique, todays) ──
const az = (a, b) => a.localeCompare(b, "gu")
function allItems(data) {
  const seen = new Map()
  for (const topic of Object.keys(data).sort(az))
    for (const s of [...data[topic]].sort((x, y) => az(x.name, y.name)))
      for (const quote of s.quotes ?? []) {
        // same cleanup as the app: drop a dangling closing quote mark
        if ((quote.text.match(/["“”]/g) ?? []).length % 2) quote.text = quote.text.replace(/\s*["”]\s*$/, "")
        const key = `${quote.vachno}|${quote.text.slice(0, 60)}`
        if (!seen.has(key)) seen.set(key, { topic, sub: s.name, quote })
      }
  return [...seen.values()]
}
function todays(all, now) {
  const day = Math.floor((now.getTime() - now.getTimezoneOffset() * 6e4) / 864e5)
  const picks = []
  for (let j = 0; picks.length < Math.min(TODAY_COUNT, all.length); j++) picks.push(all[(day * 7919 + j * 104729) % all.length])
  return picks
}

// Rotation: 5–9am #1, 9am–1pm #2, 1–5pm #3, 5–9pm #4, 9pm–5am #5
const slotOf = (h) => (h < 5 ? 4 : Math.min(4, Math.floor((h - 5) / 4)))
const themeOf = (h) => (h >= 5 && h < 12 ? "morning" : h >= 12 && h < 18 ? "afternoon" : "night")

// ── Streak: a list of local dates (YYYY-MM-DD) the widget was tapped ──
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
function streak(days, now) {
  const d = new Date(now)
  if (!days.includes(iso(d))) d.setDate(d.getDate() - 1) // today not read yet: streak still alive from yesterday
  let n = 0
  while (days.includes(iso(d))) { n++; d.setDate(d.getDate() - 1) }
  return n
}
const lastWeek = (days, now) => [6, 5, 4, 3, 2, 1, 0].map((back) => { const d = new Date(now); d.setDate(d.getDate() - back); return days.includes(iso(d)) })

// ── Everything below runs only inside Scriptable ──
const THEMES = {
  morning:   { label: "☀︎ સવાર", bg: "#ffffff", ink: "#2b241d", muted: "#857a6b", accent: "#d9822b", tagBg: "#fbeedd", tagInk: "#a8601c", off: "#eadfcd" },
  afternoon: { label: "◐ બપોર",  bg: "#fff4e2", ink: "#2b241d", muted: "#8a7457", accent: "#d9822b", tagBg: "#f7e1c2", tagInk: "#a8601c", off: "#efdcc0" },
  night:     { label: "☾ રાત",   bg: "#1c1915", ink: "#f3eee6", muted: "#9d9385", accent: "#d9822b", tagBg: "#3a2a18", tagInk: "#f0a85a", off: "#3a332b" },
}
const SIZES = { small: [170, 170], medium: [364, 170], large: [364, 382], extraLarge: [715, 382] }
const serif = (size) => new Font("GujaratiSangamMN", size) // iOS's built-in Gujarati serif
const color = (hex, a = 1) => new Color(hex, a)

const fm = () => FileManager.local()
const streakFile = () => fm().joinPath(fm().documentsDirectory(), "vachanamrut-streak.json")
function readDays() {
  // Scriptable's readString gives null (not an error) for a missing file, e.g. on first run.
  try { const days = JSON.parse(fm().readString(streakFile())); return Array.isArray(days) ? days : [] } catch { return [] }
}
function markRead(now) {
  const days = readDays()
  if (!days.includes(iso(now))) days.push(iso(now))
  fm().writeString(streakFile(), JSON.stringify(days.slice(-400)))
}

// Download once a day; keep the last copy so the widget works offline.
async function loadData() {
  const path = fm().joinPath(fm().documentsDirectory(), "vachanamrut-subtopics.json")
  const fresh = fm().fileExists(path) && Date.now() - fm().modificationDate(path).getTime() < 864e5
  if (!fresh) {
    try {
      const req = new Request(`${SITE}/subtopics.json`)
      req.timeoutInterval = 30
      const data = await req.loadJSON() // throws on an error page, so a bad download never replaces the saved copy
      fm().writeString(path, JSON.stringify(data))
      return data
    } catch (e) {
      if (!fm().fileExists(path)) throw new Error(`download failed: ${e.message ?? e}`)
    }
  }
  return JSON.parse(fm().readString(path))
}

// Today's 5 are worked out once a day and kept in a tiny file: widgets get little memory, the full data is 3 MB.
async function loadToday(now) {
  const path = fm().joinPath(fm().documentsDirectory(), "vachanamrut-today.json")
  try {
    const saved = JSON.parse(fm().readString(path))
    if (saved.date === iso(now) && saved.items.length === TODAY_COUNT) return saved.items
  } catch {}
  const items = todays(allItems(await loadData()), now)
  fm().writeString(path, JSON.stringify({ date: iso(now), items }))
  return items
}

const tapUrl = (slot) => `scriptable:///run/${encodeURIComponent(Script.name())}?slot=${slot}`
const nextHour = (now) => { const d = new Date(now); d.setHours(d.getHours() + 1, 0, 30, 0); return d }

// White card with a saffron left edge and a faint quote mark.
function background(th, family) {
  const [w, h] = SIZES[family] ?? SIZES.small
  const dc = new DrawContext()
  dc.size = new Size(w * 2, h * 2)
  dc.respectScreenScale = false
  dc.setFillColor(color(th.bg)); dc.fillRect(new Rect(0, 0, w * 2, h * 2))
  dc.setFillColor(color(th.accent)); dc.fillRect(new Rect(0, 0, 12, h * 2))
  dc.setTextColor(color(th.accent, 0.3)); dc.setFont(new Font("Georgia-Bold", 120)); dc.drawText("“", new Point(w * 2 - 90, 4))
  return dc.getImage()
}

function weekGrid(parent, days, now, th) {
  const row = parent.addStack()
  for (const [i, on] of lastWeek(days, now).entries()) {
    if (i) row.addSpacer(5)
    const box = row.addStack()
    box.size = new Size(14, 14); box.cornerRadius = 4; box.backgroundColor = color(on ? th.accent : th.off)
  }
}

function quoteWidget({ item, slot, fixed, family, th, days, now }) {
  const w = new ListWidget()
  const pad = family === "small" ? 14 : family === "medium" ? 16 : 20
  w.backgroundImage = background(th, family)
  w.setPadding(pad, pad + 6, pad, pad)

  const top = w.addStack(); top.centerAlignContent()
  const tag = top.addStack(); tag.backgroundColor = color(th.tagBg); tag.cornerRadius = 6; tag.setPadding(2, 7, 2, 7)
  const tt = tag.addText(family === "small" || family === "medium" ? item.topic : `${item.topic} › ${item.sub}`)
  tt.font = Font.semiboldSystemFont(family === "small" ? 10 : 11); tt.textColor = color(th.tagInk); tt.lineLimit = 1
  if (family !== "small") { top.addSpacer(); const l = top.addText(th.label); l.font = Font.systemFont(11); l.textColor = color(th.muted) }

  w.addSpacer(8)
  const q = w.addText(item.quote.text)
  q.font = serif({ small: 13, medium: 15 }[family] ?? 19); q.textColor = color(th.ink)
  q.lineLimit = { small: 5, medium: 3 }[family] ?? 9; q.minimumScaleFactor = 0.85
  w.addSpacer()

  const s = streak(days, now)
  if (family === "large" || family === "extraLarge") { weekGrid(w, days, now, th); w.addSpacer(8) }
  const foot = w.addStack(); foot.centerAlignContent()
  const ref = foot.addText(family === "small" ? item.quote.vach : `વચનામૃત ${item.quote.vach}`)
  ref.font = Font.systemFont(11); ref.textColor = color(th.muted); ref.lineLimit = 1
  foot.addSpacer()
  const right = foot.addText(family === "small" ? `🔥${gu(s)}` : `${fixed ? "" : `આજનું ${gu(slot + 1)}/૫ · `}🔥 ${gu(s)}`)
  right.font = Font.semiboldSystemFont(11); right.textColor = color(th.tagInk)
  return w
}

function streakWidget({ th, days, now, family }) {
  const w = new ListWidget()
  w.backgroundImage = background(th, family)
  w.setPadding(14, 20, 14, 14)
  const s = streak(days, now)
  const big = w.addText(`🔥 ${gu(s)}`); big.font = Font.boldSystemFont(40); big.textColor = color(th.ink)
  const lbl = w.addText("દિવસથી રોજ વાંચ્યું"); lbl.font = Font.systemFont(12); lbl.textColor = color(th.muted)
  w.addSpacer(10)
  weekGrid(w, days, now, th)
  w.addSpacer()
  const done = days.includes(iso(now))
  const f = w.addText(done ? "આજે વાંચ્યું ✓" : "આજે હજુ બાકી"); f.font = Font.semiboldSystemFont(11); f.textColor = color(done ? th.tagInk : th.muted)
  return w
}

// Lock screen: iOS draws these in white over the wallpaper, so no colours here.
function accessoryWidget({ item, family, days, now }) {
  const w = new ListWidget()
  if (family === "accessoryInline") {
    w.addText(`✦ ${item.quote.vach} · ${item.topic}`)
  } else if (family === "accessoryCircular") {
    w.addAccessoryWidgetBackground = true
    w.addSpacer()
    const n = w.addText(gu(streak(days, now))); n.font = Font.boldSystemFont(20); n.centerAlignText()
    const l = w.addText("🔥 દિવસ"); l.font = Font.systemFont(10); l.centerAlignText()
    w.addSpacer()
  } else {
    w.addAccessoryWidgetBackground = true
    w.setPadding(6, 8, 6, 8)
    const q = w.addText(item.quote.text); q.font = serif(12); q.lineLimit = 2
    const r = w.addText(item.quote.vach); r.font = Font.systemFont(10); r.textOpacity = 0.75
  }
  return w
}

function errorWidget(e) {
  const w = new ListWidget()
  const t = w.addText("અમૃત બિંદુ લોડ ન થયાં. ઇન્ટરનેટ ચાલુ રાખી ફરી ખોલો.")
  t.font = Font.systemFont(12)
  w.addSpacer(6)
  const d = w.addText(`v${VERSION} · ${e?.message ?? e}`) // the real reason, so a screenshot tells us what broke
  d.font = Font.systemFont(9); d.textOpacity = 0.6
  return w
}

async function main() {
  const now = new Date()
  const query = args.queryParameters ?? {}

  // Opened by tapping the widget: count today, then open that card in the app.
  if (!config.runsInWidget && query.slot !== undefined) {
    markRead(now)
    Safari.open(`${SITE}/#a=today&q=${Number(query.slot) + 1}`)
    return Script.complete()
  }

  const family = config.widgetFamily ?? "medium"
  const param = (args.widgetParameter ?? "").trim().toLowerCase()
  const fixed = /^[1-5]$/.test(param)
  const slot = fixed ? Number(param) - 1 : slotOf(now.getHours())

  let w
  try {
    const item = (await loadToday(now))[slot]
    const ctx = { item, slot, fixed, family, th: THEMES[themeOf(now.getHours())], days: readDays(), now }
    w = family.startsWith("accessory") ? accessoryWidget(ctx) : param === "streak" ? streakWidget(ctx) : quoteWidget(ctx)
  } catch (e) {
    console.error(e)
    w = errorWidget(e)
  }
  w.url = tapUrl(slot)
  w.refreshAfterDate = nextHour(now)

  if (config.runsInWidget) Script.setWidget(w)
  else await w.presentMedium() // tapped ▶ in Scriptable: show a preview
  Script.complete()
}

if (typeof ListWidget === "undefined") module.exports = { allItems, todays, slotOf, themeOf, streak, iso } // for scripts/widget.check.mjs (Node)
else main()
