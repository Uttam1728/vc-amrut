import { useEffect, useRef, useState } from "react"
import { guDigits } from "./lib/data"
import { Share2 } from "lucide-react"
import { Button } from "./components/ui/button"
export const pageUrl = (n: number) => "/yogi-pages/" + n + ".webp"
export function LetterShare({ n }: { n: number }) {
  const [file, set] = useState<File>()
  useEffect(() => {
    fetch(pageUrl(n))
      .then((r) => r.blob())
      .then((b) => set(new File([b], "Yogi-Gita-" + n + ".webp", { type: "image/webp" })))
  }, [n])
  async function share() {
    if (file && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] })
        return
      } catch (e) {
        if ((e as Error).name === "AbortError") return
      }
    }
    const a = document.createElement("a")
    a.href = pageUrl(n)
    a.download = "Yogi-Gita-" + n + ".webp"
    a.click()
  }
  return (
    <Button
      variant="ghost"
      size="icon"
      className="press size-10 text-muted-foreground"
      aria-label="પાનું શેર કરો"
      onClick={share}
    >
      <Share2 className="size-[18px]" />
    </Button>
  )
}
export function Viewer() {
  const [page, setPage] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const img = useRef<HTMLImageElement>(null)
  const points = useRef(new Map<number, number[]>()).current
  const pos = useRef({ x: 0, y: 0, k: 1 }).current
  function update(k: number, x = pos.x, y = pos.y) {
    const el = img.current!
    pos.k = Math.max(1, Math.min(k, 5))
    const limit = (v: number, w: number) => Math.sign(v) * Math.min(Math.abs(v), (w * (pos.k - 1)) / 2)
    pos.x = limit(x, el.offsetWidth)
    pos.y = limit(y, el.offsetHeight)
    el.style.transform = "translate(" + pos.x + "px," + pos.y + "px) scale(" + pos.k + ")"
  }
  useEffect(() => {
    function open(e: Event) {
      points.clear()
      setPage((e as CustomEvent).detail)
      dialog.current?.showModal()
      update(1)
    }
    window.addEventListener("letter", open)
    return () => window.removeEventListener("letter", open)
  }, [])
  const span = () => {
    const [a, b] = Array.from(points.values())
    return b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0
  }
  return (
    <dialog
      ref={dialog}
      style={{
        width: "100vw",
        height: "100dvh",
        maxWidth: "none",
        maxHeight: "none",
        background: "#161310",
        color: "white",
        overflow: "hidden",
      }}
    >
      <div style={{ display: "flex", height: "100%", flexDirection: "column" }}>
        <div className="flex justify-between p-5">
          <span>હસ્તલિખિત પત્ર · {guDigits(page || 1)} / ૧૫</span>
          <button onClick={() => dialog.current?.close()}>બંધ કરો ✕</button>
        </div>
        <div
          className="flex min-h-0 flex-1 touch-none items-center justify-center overflow-hidden"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            points.set(e.pointerId, [e.clientX, e.clientY])
          }}
          onPointerMove={(e) => {
            const a = points.get(e.pointerId)
            if (!a) return
            const d = span()
            points.set(e.pointerId, [e.clientX, e.clientY])
            if (d) update((pos.k * span()) / d)
            else update(pos.k, pos.x + e.clientX - a[0], pos.y + e.clientY - a[1])
          }}
          onLostPointerCapture={(e) => points.delete(e.pointerId)}
        >
          <img
            ref={img}
            draggable={false}
            alt="હસ્તલિખિત પત્ર"
            className="max-h-full w-full select-none object-contain"
            src={page ? pageUrl(page) : undefined}
          />
        </div>
        <div className="zoom-bar flex justify-center gap-6">
          <button className="size-10" onClick={() => update(pos.k / 1.5)}>
            −
          </button>
          <button onClick={() => update(1)}>મૂળ કદ</button>
          <button className="size-10" onClick={() => update(pos.k * 1.5)}>
            ＋
          </button>
        </div>
      </div>
    </dialog>
  )
}
