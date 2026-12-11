import { useEffect, useState } from "react"

/** Home-screen apps have no reload button and iPhone resumes the old copy, so: when the app comes back to the
 *  front (and every 30 min while open), compare our script file with the live site's; if it changed, offer a reload. */
export function useUpdateReady() {
  const [ready, setReady] = useState(false)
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
        if (live && live !== mine) setReady(true)
      } catch { /* offline: try again next time */ }
    }
    check()
    document.addEventListener("visibilitychange", check)
    const t = setInterval(check, 30 * 60_000)
    return () => (document.removeEventListener("visibilitychange", check), clearInterval(t))
  }, [])
  return ready
}
