/** Updates by itself, with no button. The worker (public/sw.js) saves a new version in the background and takes over only
 *  when all of it is on the phone; then the page reloads on the same screen. Never while something is being typed or a
 *  sheet is open: it waits until that's finished. Called once from main.tsx, production only. */
export function keepUpdated() {
  const sw = navigator.serviceWorker
  let controlled = !!sw.controller // the very first worker taking over isn't an update
  let waiting = false
  const busy = () =>
    [...document.querySelectorAll<HTMLInputElement>("input:not([type=checkbox], [type=radio], [type=range], [type=hidden]), textarea")].some((f) => f.value) || !!document.querySelector("[role=dialog], [role=menu]")
  const reload = () => {
    if (busy()) return void setTimeout(reload, 1000)
    sessionStorage.setItem("updateScroll", String(document.querySelector("main")?.scrollTop ?? 0)) // the screen itself is in the address
    location.reload()
  }
  sw.addEventListener("controllerchange", () => {
    if (controlled && !waiting) (waiting = true, reload())
    controlled = true
  })
  // The browser looks for a new version on opening. A home-screen app is resumed rather than opened, so also look when it
  // comes back to the front (at most once a minute) and every 30 min.
  let last = Date.now()
  const look = () => {
    if (document.visibilityState !== "visible" || Date.now() - last < 60_000) return
    last = Date.now()
    sw.getRegistration().then((r) => r?.update()).catch(() => {}) // offline: next time
  }
  document.addEventListener("visibilitychange", look)
  setInterval(look, 30 * 60_000)
  sw.register("/sw.js", { updateViaCache: "none" }).catch(() => {})
}

/** After an update's reload: how far down the screen was (once), else null. */
export function takeScroll() {
  const y = sessionStorage.getItem("updateScroll")
  sessionStorage.removeItem("updateScroll")
  return y === null ? null : Number(y)
}
