import { moving, Transfer } from "./Transfer"
import { YogiReader } from "./yogi-gita"
import { YogiGita } from "./features/yogi"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { MotionConfig } from "motion/react"
import "./index.css"
import App from "./App.tsx"
import { boot } from "./library"
import "./yogi-gita.css"
import "./reading.css"
import { useState, useEffect } from "react"
import { keepUpdated } from "./lib/updateReady"

const params = new URLSearchParams(location.search)
const yg = location.pathname === "/yogi-gita"
const deck = yg && params.has("deck")
const chapter = yg && params.has("section")
const phone = ["localhost", "127.0.0.1"].includes(location.hostname) && params.has("phone")
if (!moving && !deck && !chapter && !phone) boot()
if (yg) document.documentElement.dataset.edition="yg"
if (yg) document.documentElement.classList.add("prayer-deck")
document.addEventListener("click", (e) => {
  const a = (e.target as Element).closest("a")
  if (!a || e.metaKey || e.ctrlKey || a.origin !== location.origin || a.pathname !== "/yogi-gita") return
  if (new URL(a.href).searchParams.has("deck") && !deck) {
    const u = new URL(a.href)
    u.searchParams.set("fromList", "1")
    a.href = u.href
  }
})
function Root() {
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const fail = () => setFailed(true)
    addEventListener("bookerror", fail)
    return () => removeEventListener("bookerror", fail)
  }, [])
  if (phone)
    return (
      <div className="flex h-dvh items-center justify-center bg-stone-700">
        <iframe
          title="મોબાઇલ"
          allow="web-share"
          src={yg ? "/yogi-gita" : "/"}
          style={{ width: "min(100%,390px)", height: "min(100%,844px)", border: 0 }}
        />
      </div>
    )
  return (
    <>
      {deck ? <YogiReader /> : chapter ? <YogiGita /> : <App />}
      {failed && (
        <button className="fixed top-2 left-2 z-50 rounded-lg bg-card p-4" onClick={() => location.reload()}>
          ફરી પ્રયાસ કરો
        </button>
      )}
    </>
  )
}

// Offline + installable. Production only: a caching worker would fight Vite's hot reload in dev.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  // The worker saves every file of the app on install (see public/sw.js), so offline works from the first visit.
  keepUpdated()
  // Ask the browser not to clear the saved app when the phone runs low on space.
  navigator.storage?.persist?.().catch(() => {})
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {/* every Motion animation follows the phone's "reduce motion" setting */}
    <MotionConfig reducedMotion="user">
      {moving ? <Transfer /> : <Root />}
    </MotionConfig>
  </StrictMode>,
)
