// Daily reminder: turn it on/off in this browser, one per book — 9:00 Vachanamrut, 9:05 Swamini Vato, Yogi Gita and Satsang Diksha (the book you're in). The server side is functions/api/push.ts (stores the
// subscription) and push-worker/ (sends today's first amrut bindu every morning). Works on Android, computers,
// and iPhone only from the Home Screen app (Apple's rule) — in a Safari tab we show "add to Home Screen" instead.
import { useSyncExternalStore } from "react"
import { readBook } from "@/lib/store"
import type { Book as BookId } from "../library"
const activeBook = (): BookId => location.pathname === "/yogi-gita" ? "yg" : readBook()

/** Public half of the signing key (the private half is a secret of push-worker/, never in the repo). */
const VAPID_PUBLIC = "BKS2zT4VZRVDQPRzgsp7Lx_GtuYFuXs8cz4sI7K8z7WpuZwO84DcgUm8NB9njul9i9zSPCnzHhPOz7gfo0D4vJ0"

/**
 * on · off · denied (blocked in the phone's settings; only the user can undo it there) ·
 * install (iPhone in a Safari tab: add to Home Screen first) · unsupported (this browser can't) · checking
 */
export type PushState = "checking" | "on" | "off" | "denied" | "install" | "unsupported"

const iPhone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
const installed = () => matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true
const can = () => import.meta.env.PROD && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window

let state: PushState = "checking"
const set = (s: PushState) => { state = s; dispatchEvent(new Event("pushchange")) }
const subscribe = (cb: () => void) => (addEventListener("pushchange", cb), () => removeEventListener("pushchange", cb))
/** Which books' reminders this browser has on (the server keeps the same per subscription). */
const books = (): BookId[] => JSON.parse(localStorage.getItem("reminderBooks") ?? "[]")
const setBooks = (b: BookId[]) => localStorage.setItem("reminderBooks", JSON.stringify(b))
/** "on" only when that book's reminder is on; the browser's one subscription serves all books. */
export const usePush = (book: BookId = activeBook()): PushState => {
  return useSyncExternalStore(subscribe, () => state === "on" && !books().includes(book) ? "off" : state)
}

async function check() {
  if (iPhone() && !installed()) return set("install")
  if (!can()) return set("unsupported")
  if (Notification.permission === "denied") return set("denied")
  const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription().catch(() => null)
  if (localStorage.getItem("reminderBooks") === null) setBooks(sub ? ["vach"] : []) // on before Swamini Vato: that was the Vachanamrut one
  set(sub && Notification.permission === "granted" ? "on" : "off")
}
check()

const send = (method: "POST" | "DELETE", body: unknown) =>
  fetch("/api/push", { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) })

/** Must run inside a tap (iPhone asks for permission only then). Resolves to a message to show, or null when on. */
export async function turnOn(book: BookId = activeBook()): Promise<string | null> {
  if (!navigator.onLine) return "ઇન્ટરનેટ ચાલુ કરીને ફરી પ્રયાસ કરો"
  const ok = await Notification.requestPermission()
  if (ok !== "granted") { set(ok === "denied" ? "denied" : "off"); return ok === "denied" ? null : "મંજૂરી ન મળી" }
  const reg = await navigator.serviceWorker.ready
  const b64 = VAPID_PUBLIC.replace(/-/g, "+").replace(/_/g, "/")
  const key = Uint8Array.from(atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4)), (c) => c.charCodeAt(0))
  try {
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }))
    const r = await send("POST", { ...sub.toJSON(), book })
    if (!r.ok) { if (!books().length) await sub.unsubscribe(); throw new Error(String(r.status)) }
    setBooks([...new Set([...books(), book])])
    set("on")
    return null
  } catch {
    set(books().length ? "on" : "off")
    return "ચાલુ ન થયું — ઇન્ટરનેટ તપાસીને ફરી પ્રયાસ કરો"
  }
}

/** Turns off that book's reminder; the browser unsubscribes once all are off. */
export async function turnOff(book: BookId = activeBook()) {
  const left = books().filter((b) => b !== book)
  setBooks(left)
  const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription()
  if (sub) {
    send("DELETE", { endpoint: sub.endpoint, book }).catch(() => {}) // offline: the server drops it after a failed send anyway
    if (!left.length) await sub.unsubscribe()
  }
  set(left.length && sub ? "on" : "off")
}
