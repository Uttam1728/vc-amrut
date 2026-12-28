// vachanamrut-push — sends the daily reminders (crons in wrangler.toml): 9:00 AM India time the Vachanamrut,
// 9:05 AM Swamini Vato, Yogi Gita and Satsang Diksha, each to the browsers that turned that book's reminder on.
// Today's first quote, picked by the app's own code (web/src/lib/today.ts, lib/vato.ts), so it always matches Today.
// Subscriptions come from the app via web/functions/api/push.ts, in the shared D1 database.
import { buildPushHTTPRequest } from "@pushforge/builder"
import { canonicalQuotes, cleanText, indiaDay, todaysPicks, yogiIndexes } from "../../web/src/lib/today"
import groups from "../../web/src/yogi-gita.json"
import { vachName } from "../../web/src/lib/vach"
import { type Vat, vatoData } from "../../web/src/lib/vato"
import { type Card, dikshaData } from "../../web/src/lib/diksha"

type D1 = {
  prepare(sql: string): { bind(...v: unknown[]): { run(): Promise<unknown>; all<T>(): Promise<{ results: T[] }> } }
}
type Env = { DB: D1; VAPID_PRIVATE: string; SEND_KEY?: string }
type Sub = { endpoint: string; p256dh: string; auth: string }
type Quote = { vachno: number; vach: string; text: string }

const SITE = "https://amrutbindu.pages.dev"
type Book = "vach" | "sv" | "yg" | "sd"
// Per book: the cron that sends it, the notification title, and the D1 columns (fixed names, never from a request).
const BOOKS = {
  vach: { cron: "30 3 * * *", title: "આજનું અમૃત બિંદુ 🌅", on: "vach", last: "last_sent", tag: "today" },
  yg: { cron: "35 3 * * *", title: "યોગી ગીતા · આજની પ્રેરણા 🌅", on: "yg", last: "last_sent_yg", tag: "today-yg" },
  sv: { cron: "35 3 * * *", title: "સ્વામીની વાતો · આજની વાત 🌅", on: "sv", last: "last_sent_sv", tag: "today-sv" },
  sd: { cron: "35 3 * * *", title: "સત્સંગ દીક્ષા · આજનો શ્લોક 🌅", on: "sd", last: "last_sent_sd", tag: "today-sd" },
} as const
const indiaDate = (day: number) => new Date(day * 864e5).toISOString().slice(0, 10)

/** Today's message: the first of today's 5, cut to fit a notification. */
async function todaysMessage(day: number, book: Book) {
  if (book === "yg") {
    const [life, heart] = groups
    const [index] = yogiIndexes(day, life.length + heart.length)
    const topic = index < life.length ? "જીવન ભાવના" : "હૃદયની વાતો"
    const text = cleanText(index < life.length ? life[index] : heart[index - life.length]).trim()
    const body = topic + "\n" + (text.length > 175 ? text.slice(0, 174).trimEnd() + "…" : text)
    return { web_push: 8030, notification: { title: BOOKS.yg.title, body, navigate: SITE + "/yogi-gita?deck=today", lang: "gu", tag: BOOKS.yg.tag } }
  }
  const get = (file: string) => fetch(`${SITE}/${file}`, { cf: { cacheTtl: 300 } } as RequestInit).then((r) => r.json())
  const data = book === "sd"
    ? dikshaData((await get("diksha.json")) as Card[])
    : book === "sv"
    ? vatoData(((await get("vato.json")) as { vato: Vat[] }).vato).data
    : ((await get("subtopics.json")) as Record<string, { name: string; quotes?: Quote[] }[]>)
  const first = todaysPicks(canonicalQuotes(data), day)[0]
  // Line 1: where it's from and the topic ("વચનામૃત ગઢડા અંત્ય ૨૭ · ભગવાનનો નિશ્ચય" / "સ્વામીની વાતો ૧/૭ · સાધુનો મહિમા"); then the text.
  const name = book === "sd" ? `સત્સંગ દીક્ષા ${first.quote.vach}` : book === "sv" ? `સ્વામીની વાતો ${first.quote.vach}` : `વચનામૃત ${vachName(first.quote.vach)}`
  const where = `${name} · ${first.topic}`
  const text = cleanText(first.quote.text).trim()
  const room = 200 - where.length // phones show about 4–5 lines; the full quote is one tap away
  const body = `${where}\n${text.length > room ? `${text.slice(0, room - 1).trimEnd()}…` : text}`
  // Declarative Web Push: newer iPhones show this on their own; others hand it to the app's sw.js "push" handler.
  const b = BOOKS[book] // separate tags, so the 9:05 one doesn't replace the 9:00 one
  return { web_push: 8030, notification: { title: b.title, body, navigate: `${SITE}/#a=today${book === "vach" ? "" : `&b=${book}`}`, lang: "gu", tag: b.tag } }
}

/** Send one notification to one browser. */
async function push(env: Env, s: Sub, payload: object) {
  const req = await buildPushHTTPRequest({
    privateJWK: env.VAPID_PRIVATE,
    subscription: { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
    // no "topic": Apple rejects it (400 BadWebPushTopic); the notification's own tag already replaces an older one
    message: { payload: payload as never, adminContact: SITE, options: { ttl: 6 * 3600, urgency: "normal" } },
  })
  return fetch(req.endpoint, { method: "POST", headers: req.headers, body: req.body })
}

/** 9:00 AM: remind the owner (push_subs.owner = 1) of open feedback, every day until it is marked resolved. */
export async function pingFeedback(env: Env, send = push) {
  const { results: open } = await env.DB.prepare(
    "SELECT id, kind, message, name FROM feedback WHERE resolved = ? ORDER BY id DESC",
  ).bind(0).all<{ id: number; kind: string; message: string; name: string | null }>()
  if (!open.length) return { open: 0, sent: 0 }
  const label: Record<string, string> = { mistake: "ભૂલ", suggestion: "સૂચન" }
  const lines = open.slice(0, 3).map((f) => {
    const text = f.message.replace(/\s+/g, " ")
    return `#${f.id} ${label[f.kind] ?? "અન્ય"}${f.name ? ` · ${f.name}` : ""}: ${text.length > 80 ? `${text.slice(0, 79)}…` : text}`
  })
  const payload = { web_push: 8030, notification: {
    title: `${open.length} પ્રતિભાવ બાકી`, body: lines.join("\n"), navigate: `${SITE}/api/admin`, lang: "gu", tag: "feedback",
  } }
  const { results: owners } = await env.DB.prepare("SELECT endpoint, p256dh, auth FROM push_subs WHERE owner = ?").bind(1).all<Sub>()
  let sent = 0
  for (const o of owners) {
    const r = await send(env, o, payload)
    if (r.ok) sent++
    else console.error("feedback ping failed", r.status)
  }
  return { open: open.length, sent }
}

/** Send to everyone not yet sent today. `force` (a test): send again even if already sent today. */
async function sendAll(env: Env, book: Book, force = false) {
  const day = indiaDay()
  const today = indiaDate(day)
  const { on, last } = BOOKS[book]
  const payload = await todaysMessage(day, book)
  const { results: subs } = await env.DB.prepare(
    `SELECT endpoint, p256dh, auth FROM push_subs WHERE ${on} = 1 AND (? OR ${last} IS NULL OR ${last} <> ?)`,
  ).bind(force ? 1 : 0, today).all<Sub>()

  const count = { sent: 0, removed: 0, failed: 0 }
  const errors = new Set<string>() // why sends failed (first few kinds), for the log / test
  // ponytail: 20 at a time is plenty for hundreds of readers; past ~5,000, split the list across several cron runs.
  for (let i = 0; i < subs.length; i += 20)
    await Promise.all(subs.slice(i, i + 20).map(async (s) => {
      try {
        const r = await push(env, s, payload)
        if (r.ok) {
          count.sent++
          await env.DB.prepare(`UPDATE push_subs SET ${last} = ?, fails = 0 WHERE endpoint = ?`).bind(today, s.endpoint).run()
        } else if (r.status === 404 || r.status === 410) { // turned off or app removed: forget it
          count.removed++
          await env.DB.prepare("DELETE FROM push_subs WHERE endpoint = ?").bind(s.endpoint).run()
        } else throw new Error(`${new URL(s.endpoint).host} ${r.status} ${(await r.text()).slice(0, 120)}`)
      } catch (e) {
        count.failed++ // after 5 failed mornings in a row, drop it
        if (errors.size < 3) errors.add(String((e as Error).message ?? e))
        await env.DB.prepare("UPDATE push_subs SET fails = fails + 1 WHERE endpoint = ?").bind(s.endpoint).run()
        await env.DB.prepare("DELETE FROM push_subs WHERE endpoint = ? AND fails >= 5").bind(s.endpoint).run()
      }
    }))
  return { book, day: today, message: payload.notification.body, ...count, of: subs.length, errors: [...errors] }
}

export default {
  async scheduled(event: { cron: string }, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }) {
    for (const book of Object.keys(BOOKS) as Book[]) {
      if (event.cron === BOOKS[book].cron)
        ctx.waitUntil(sendAll(env, book).then((r) => console.log("daily reminder", JSON.stringify(r))))
    }
    if (event.cron === BOOKS.vach.cron) ctx.waitUntil(pingFeedback(env).then((r) => console.log("feedback ping", JSON.stringify(r))))
  },
  // For the owner only: /send?key=…[&book=sv|sd] sends now (a test, ignores "already sent today"). Without the key: nothing.
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url)
    if (url.pathname !== "/send" || !env.SEND_KEY || url.searchParams.get("key") !== env.SEND_KEY) return new Response("Not found", { status: 404 })
    return Response.json(await sendAll(env, (["sv", "sd"] as const).find((b) => b === url.searchParams.get("book")) ?? "vach", true))
  },
}
