import { useEffect, useState } from "react"

/** Home-screen apps have no reload button and iPhone resumes the old copy, so: when the app comes back to the
 *  front (and every 30 min while open), compare our script file with the live site's; if it changed, offer the update.
 *  Returns the bar's state ("" = hidden) and what a tap does. */
export function useUpdateReady() {
  const [state, setState] = useState<"" | "ready" | "updating" | "failed">("")
  useEffect(() => {
    const mine = document.querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/"]')?.getAttribute("src")
    if (!import.meta.env.PROD || !mine) return
    let last = 0
    const check = async () => {
      if (document.visibilityState !== "visible" || Date.now() - last < 60_000) return
      last = Date.now()
      try {
        const html = await (await fetch(`/?check=${Date.now()}`, { cache: "no-store" })).text()
        const live = html.match(/<script[^>]+src="([^"]*\/assets\/[^"]+\.js)"/)?.[1]
        if (live && live !== mine) setState((s) => s || "ready")
      } catch { /* offline: try again next time */ }
    }
    check()
    document.addEventListener("visibilitychange", check)
    const t = setInterval(check, 30 * 60_000)
    return () => (document.removeEventListener("visibilitychange", check), clearInterval(t))
  }, [])

  // Pages come from the saved copy (sw.js), so a plain reload shows the old version until the new one is fully saved:
  // have the worker fetch it, and reload only when it takes over.
  const update = async () => {
    setState("updating")
    const sw = navigator.serviceWorker
    const reg = await sw?.getRegistration().catch(() => undefined)
    if (!reg) return location.reload()
    const fail = () => setState("failed")
    sw.addEventListener("controllerchange", () => location.reload(), { once: true })
    setTimeout(fail, 120_000)
    try { await reg.update() } catch { return fail() } // offline
    const next = reg.installing ?? reg.waiting
    if (!next || next.state === "activated") return location.reload() // already saved
    next.addEventListener("statechange", () => next.state === "redundant" && fail()) // a file didn't download
  }
  return [state, update] as const
}
