import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { AnimatePresence, Reorder, animate, motion, useDragControls, useMotionValue, useReducedMotion, useTransform } from "motion/react"
import { ChevronLeft, ChevronRight, GripVertical, Heart, ListOrdered, Shuffle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer"
import { cn } from "@/lib/utils"
import { Glassy } from "@/components/glass"
import { type Item, isSaved, quoteKey, toggleSaved, useTextSize } from "@/lib/store"
import { VachRef, QuoteActions, Shlok } from "@/features/quote-card"
import { Ink } from "@/features/portrait"
import { L } from "@/lib/data"

/**
 * ↔ cards only: toss left = next, right = previous, like a deck. (Up/down only scrolls a long quote's text.)
 * The top card tracks the finger 1:1 via a motion value (no React state per move); it lifts — bigger
 * shadow — as it travels, and the card beneath grows into place from the same value so they never drift.
 */
/** `label`: the line under the Vachanamrut reference — topic › subtopic, just the subtopic, or nothing when it's already picked above. */
export function Deck({ items, start, onIndex, link, label, onReorder }: {
  items: Item[]; start: number; onIndex: (n: number) => void; link: (n: number) => string; label: (it: Item) => string | undefined
  onReorder?: (items: Item[]) => void
}) {
  const identity = () => items.map((_, k) => k)
  const [order] = useState(identity)
  const [i, setI] = useState(() => Math.min(Math.max(start, 0), items.length - 1))
  const [jump, setJump] = useState({ key: 0, shuffle: false })
  const [sheet, setSheet] = useState(false)
  const [pill, setPill] = useState<string | null>(null)
  const [burst, setBurst] = useState(0)
  const px = useMotionValue(0)
  const reduce = useReducedMotion()
  const topQuote = useRef<HTMLQuoteElement>(null)
  const lastTap = useRef(0)
  // Which card waits underneath: the next one, or — while dragging right — the previous one.
  const [under, setUnder] = useState<"next" | "prev">("next")
  const busy = useRef(false)
  const interacted = useRef(false)
  const n = items.length

  const away = () => Math.max(innerWidth, 400) * 1.2
  const rotate = useTransform(px, [-300, 0, 300], [-10, 0, 10])
  const progress = useTransform(px, (a) => Math.min(Math.abs(a) / 200, 1))
  const scale1 = useTransform(progress, [0, 1], [0.95, 1])
  const y1 = useTransform(progress, [0, 1], [9, 0])

  const say = (text: string) => setPill(text)
  useEffect(() => {
    if (!pill) return
    const t = setTimeout(() => setPill(null), 2200)
    return () => clearTimeout(t)
  }, [pill])

  useEffect(() => onIndex(order[i]), [i, order]) // eslint-disable-line react-hooks/exhaustive-deps

  // After the top card changes: the new top starts centred.
  useLayoutEffect(() => {
    px.set(0)
    busy.current = false
  }, [i, jump.key]) // eslint-disable-line react-hooks/exhaustive-deps

  // First visit only: nudge the top card so the swipe is discoverable.
  useEffect(() => {
    if (items.length < 2 || localStorage.getItem("swipeHint")) return
    say("← સ્વાઇપ કરો →")
    const nudge = setTimeout(async () => {
      if (reduce || interacted.current) return
      await animate(px, -56, { type: "spring", duration: 0.45, bounce: 0 })
      if (interacted.current) return
      await animate(px, 0, { type: "spring", duration: 0.6, bounce: 0.35 })
    }, 700)
    localStorage.setItem("swipeHint", "1")
    return () => clearTimeout(nudge)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Throw the top card off-screen: dir -1 (left) → next card, dir +1 (right) → previous card.
  // Either way the card underneath is already the right one, so it simply grows into place. Endless both ways.
  const toss = (dir: number, velocity = 0) => {
    if (busy.current || n < 2) return false
    interacted.current = true
    busy.current = true
    setUnder(dir < 0 ? "next" : "prev")
    navigator.vibrate?.(6)
    const done = () => (setI((i - dir + n) % n), setUnder("next"))
    if (reduce) return done(), true
    const edge = innerWidth * 0.8
    const fly = animate(px, dir * away(), {
      type: "spring", velocity, stiffness: 320, damping: 34,
      onUpdate: (v) => Math.abs(v) > edge && (fly.stop(), done()),
    })
    return true
  }
  const jumpTo = (original: number) => {
    setI(order.indexOf(original))
    setJump({ key: jump.key + 1, shuffle: false })
    setSheet(false)
  }
  // Shuffle = jump to a random card of this deck (never the current one); the deck keeps its order.
  const randomCard = () => {
    if (n < 2) return
    const r = (i + 1 + Math.floor(Math.random() * (n - 1))) % n
    setI(r)
    setJump({ key: jump.key + 1, shuffle: true })
    navigator.vibrate?.([8, 40, 8])
  }

  // One hand-rolled gesture for the whole card (the browser never gets to scroll it, so it can't steal swipes):
  //  · sideways anywhere → left = next, right = previous
  //  · up/down → only scrolls a long quote's text; the card itself never moves up or down
  // A swipe counts if it went 50px, was fast, or was a quick 20px flick.
  type Gesture = { x0: number; y0: number; t0: number; axis?: "x" | "y" | "pending"; s0: number; pts: { x: number; y: number; t: number }[] }
  const g = useRef<Gesture | null>(null)
  const inertia = useRef<{ stop: () => void } | null>(null)

  const onPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if ((e.target as Element).closest("button,a,input") || busy.current) return
    interacted.current = true
    px.stop()
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* not a live pointer (e.g. synthetic) — bubbling still delivers moves */ }
    inertia.current?.stop()
    g.current = { x0: e.clientX, y0: e.clientY, t0: performance.now(), s0: topQuote.current?.scrollTop ?? 0, pts: [] }
  }

  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const s = g.current
    if (!s) return
    const dx = e.clientX - s.x0, dy = e.clientY - s.y0
    if (!s.axis) {
      if (Math.hypot(dx, dy) < 8) return
      const body = topQuote.current
      const scrollable = body && body.scrollHeight > body.clientHeight + 1
      s.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y"
      if (!scrollable && s.axis === "y") s.axis = "pending"
    }
    // Short cards have no vertical scroll. Ignore a vertical lead-in until
    // horizontal intent is clear, and never interpret a vertical drag as a tap.
    if (s.axis === "pending") {
      if (Math.abs(dx) <= Math.max(8, Math.abs(dy))) return
      s.axis = "x"
    }
    s.pts = [...s.pts.filter((p) => performance.now() - p.t < 100), { x: e.clientX, y: e.clientY, t: performance.now() }]
    const give = n < 2 ? 0.15 : 1 // a lone card only gives a little
    if (s.axis === "x") {
      setUnder(dx > 0 ? "prev" : "next")
      return px.set(dx * give)
    }
    const bq = topQuote.current
    const max = bq ? bq.scrollHeight - bq.clientHeight : 0
    if (bq && max >= 1) bq.scrollTop = Math.max(0, Math.min(s.s0 - dy, max)) // long quote: scroll its text
  }

  const onPointerUp = () => {
    const s = g.current
    g.current = null
    if (!s) return
    if (s.axis === "pending") return
    if (!s.axis) return onTap()
    const [a, b] = [s.pts[0], s.pts[s.pts.length - 1]]
    const dt = a && b && b.t > a.t ? (b.t - a.t) / 1000 : 0
    const vel = dt ? (s.axis === "x" ? b.x - a.x : b.y - a.y) / dt : 0
    const bq = topQuote.current
    if (s.axis === "y") {
      // up/down only scrolls a long quote's text: let it glide
      const max = bq ? bq.scrollHeight - bq.clientHeight : 0
      if (bq && max >= 1 && !reduce)
        inertia.current = animate(bq.scrollTop, 0, {
          // no min/max: Motion would spring back and forth at the edge; the browser already clamps scrollTop
          type: "inertia", velocity: -vel, power: 0.6, timeConstant: 300,
          onUpdate: (v) => (bq.scrollTop = v),
        })
      return
    }
    const off = px.get()
    const dir = Math.sign(off || vel)
    const quick = performance.now() - s.t0 < 350 && Math.abs(off) > 20
    if (Math.abs(off) > 50 || Math.abs(vel) > 250 || quick) {
      if (dir && toss(dir, vel)) return
    }
    animate(px, 0, reduce ? { duration: 0 } : { type: "spring", duration: 0.3, bounce: 0 }) // straight back
  }

  // Double-tap a card to add it to favorites (never removes — a second double-tap just replays the heart).
  const onTap = () => {
    const q=items[order[i]].quote
    if(q.vachno<=-501){window.dispatchEvent(new CustomEvent("letter",{detail:q.no}));return}
    const now = Date.now()
    if (now - lastTap.current < 320) {
      const it = items[order[i]]
      if (!isSaved(it)) toggleSaved(it)
      setBurst((b) => b + 1)
      navigator.vibrate?.(10)
      lastTap.current = 0
    } else lastTap.current = now
  }

  const step = under === "prev" ? -1 : 1
  const visible = [...new Set([0, 1, 2].map((d) => order[(((i + d * step) % n) + n) % n]))]
  const enterFrom = { opacity: 0, scale: 0.98 }

  return (
    <div className="flex min-h-0 flex-1 flex-col pb-0">
      {/* progress */}
      <div className={cn("mx-4 mt-2 h-0.5 overflow-hidden rounded-full bg-muted", items.length < 2 && "invisible")}>
        <div
          className="h-full origin-left bg-saffron transition-transform duration-200 ease-(--ease-out)"
          style={{ transform: `scaleX(${(i + 1) / items.length})` }}
        />
      </div>

      <motion.div
        key={jump.key}
        initial={jump.key && !reduce ? enterFrom : false}
        animate={{ opacity: 1, scale: 1, rotate: 0, y: 0 }}
        transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
        className="relative mx-3 md:mx-4 mt-2 mb-3 min-h-0 flex-1"
      >
        {visible
          .map((k, depth) => {
            const it = items[k]
            const top = depth === 0
            return (
              <motion.figure
                key={quoteKey(it.quote) + k}
                aria-hidden={!top} inert={!top}
                onPointerDown={top ? onPointerDown : undefined}
                onPointerMove={top ? onPointerMove : undefined}
                onPointerUp={top ? onPointerUp : undefined}
                onPointerCancel={top ? () => { if (g.current) { g.current = null; px.set(0) } } : undefined}
                style={
                  top ? { x: px, rotate, zIndex: 3 }
                  : depth === 1 ? { scale: scale1, y: y1, zIndex: 2 } : { scale: 0.9, y: 18, zIndex: 1 }
                }
                className={cn(
                  "reading-sheet card-glow crystal absolute inset-0 flex origin-bottom flex-col rounded-3xl border bg-card px-[18px] md:px-6 pt-6 pb-4 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-8px_rgba(0,0,0,0.12)] select-none will-change-transform",
                  !top && "pointer-events-none",
                  top && "touch-none",
                )}
              >
                <motion.div className="flex min-h-0 flex-1 flex-col" style={{ opacity: top ? 1 : depth === 1 ? progress : 0 }}>
                  {it.quote.vachno<=-501 ? <VachRef item={it}/> :
                    <div className="reading-label"><span aria-hidden>“</span><p>{label(it) || it.topic}</p></div>}
                  <blockquote
                    ref={top ? topQuote : undefined}
                    className={cn(
                      "min-h-0 flex-1 touch-none overflow-y-auto overscroll-contain [scrollbar-width:none] font-serif text-(length:--qs) leading-[1.9] text-card-foreground",
                    )}
                  >
                    {it.quote.vachno<=-501?<img className="h-full w-full object-contain" draggable={false} src={"/yogi-pages/"+it.quote.no+".webp"} alt={it.quote.text}/>:<Passage item={it}/>}
                  </blockquote>
                  <figcaption className="mt-3 border-t pt-2">
                    <QuoteActions item={it} url={link(k)} advance={top && n > 1 ? () => toss(-1) : undefined} />
                  </figcaption>
                </motion.div>
              </motion.figure>
            )
          })
          .reverse()}

        {/* double-tap heart */}
        {burst > 0 && (
          <motion.div
            key={burst}
            aria-hidden
            className="pointer-events-none absolute inset-0 z-20 grid place-items-center"
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{ opacity: [0, 1, 1, 0], scale: [0.4, 1.15, 1, 1.1] }}
            transition={{ duration: 0.85, times: [0, 0.25, 0.65, 1], ease: "easeOut" }}
          >
            <Heart className="size-24 fill-rose-500 text-rose-500 drop-shadow-[0_8px_24px_rgba(244,63,94,0.45)]" />
          </motion.div>
        )}

        {/* hints + confirmations: a toast that springs in and morphs between messages */}
        <div aria-live="polite" className="pointer-events-none absolute inset-x-0 -bottom-6 z-30 flex justify-center">
          <AnimatePresence mode="popLayout">
            {pill && (
              <Glassy key={pill} size="sm" pull={false} className="font-medium">
              <motion.span
                key={pill}
                layout
                initial={reduce ? false : { opacity: 0, y: 10, scale: 0.9, filter: "blur(4px)" }}
                animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.95, filter: "blur(4px)" }}
                transition={{ type: "spring", duration: 0.4, bounce: 0.25 }}
                className="glass rounded-full px-3.5 py-1.5 text-xs font-medium text-foreground"
              >
                {pill}
              </motion.span>
              </Glassy>
            )}
          </AnimatePresence>
        </div>
      </motion.div>

      {/* controls */}
      <div className={cn("flex items-center justify-between px-2", items.length < 2 && "hidden")}>
        <Button variant="ghost" size="icon" className="press size-10 text-muted-foreground" aria-label="કોઈ પણ એક · Random quote" onClick={randomCard}>
          <Shuffle className="size-[18px]" />
        </Button>
        <Button variant="ghost" size="icon" className="press size-10" onClick={() => toss(1)} aria-label={L().prev}>
          <ChevronLeft className="size-5" />
        </Button>
        <Drawer open={sheet} onOpenChange={setSheet} showSwipeHandle>
          <DrawerTrigger render={<Button variant="ghost" className="press h-10 min-w-20 gap-1.5 px-3 text-sm font-normal tabular-nums" aria-label={`${L().one} પર જાઓ`} />}>
            <RollingNumber value={i + 1} /> <span className="text-muted-foreground">/ {items.length}</span>
          </DrawerTrigger>
          <JumpSheet items={items} current={order[i]} onJump={jumpTo} onReorder={onReorder} />
        </Drawer>
        <Button variant="ghost" size="icon" className="press size-10" onClick={() => toss(-1)} aria-label={L().next}>
          <ChevronRight className="size-5" />
        </Button>
        <Button variant="ghost" size="icon" className="press size-10 text-muted-foreground" onClick={() => setSheet(true)} aria-label={L().list}>
          <ListOrdered className="size-[18px]" />
        </Button>
      </div>
    </div>
  )
}

/** Digits roll on a drum to their new value, with a small overshoot (idea: transitions.dev "Number pop-in"). */
function RollingNumber({ value }: { value: number }) {
  const digits = String(value).split("")
  return (
    <span className="inline-flex leading-none tabular-nums" aria-label={String(value)}>
      {digits.map((d, k) => (
        // keyed from the right, so the ones column keeps its place when 9 → 10
        <span key={digits.length - k} aria-hidden className="relative inline-block h-[1em] w-[1ch] overflow-hidden">
          <span className="drum absolute inset-x-0 top-0 flex flex-col" style={{ transform: `translateY(${-Number(d)}em)` }}>
            {"0123456789".split("").map((x) => <span key={x} className="h-[1em] text-center">{x}</span>)}
          </span>
        </span>
      ))}
    </span>
  )
}

/** Bottom sheet listing every card in the deck, grouped by subtopic. Tap to jump straight there. */
function JumpSheet({ items, current, onJump, onReorder }: { items: Item[]; current: number; onJump: (k: number) => void; onReorder?: (items: Item[]) => void }) {
  const currentRow = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    requestAnimationFrame(() => currentRow.current?.scrollIntoView({ block: "center" }))
  }, [])
  return (
    <DrawerContent initialFocus={false} className="h-[85dvh] pb-[env(safe-area-inset-bottom,0px)]">
      <DrawerHeader className="text-left">
        <DrawerTitle>{L().one} પર જાઓ</DrawerTitle>
        {onReorder && <p className="text-xs text-muted-foreground">ક્રમ બદલવા <GripVertical className="inline size-3.5 align-[-2px]" /> પકડીને ખેંચો</p>}
      </DrawerHeader>
      {onReorder ? (
        // Your own list: drag the grip to reorder (idea: transitions.dev "To-do reorder"); rows make room as you drag.
        <Reorder.Group axis="y" values={items} onReorder={onReorder} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pt-2 pb-4">
          {items.map((it, k) => <ReorderRow key={quoteKey(it.quote)} item={it} n={k} current={k === current} onJump={() => onJump(k)} />)}
        </Reorder.Group>
      ) : (
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pt-2 pb-4">
        {items.map((it, k) => (
          <div key={quoteKey(it.quote) + k}>
            {(k === 0 || items[k - 1].sub !== it.sub) && (
              <p className="sticky top-0 z-10 bg-popover/95 px-3 pt-4 pb-2 text-xs font-medium text-muted-foreground backdrop-blur-sm">{it.sub}</p>
            )}
            {k > 0 && items[k - 1].sub === it.sub && <div aria-hidden className="mr-3 ml-[3.25rem] border-t" />}
            <button
              ref={k === current ? currentRow : undefined}
              onClick={() => onJump(k)}
              className={cn("press my-0.5 flex w-full items-baseline gap-3 rounded-xl px-3 py-3 text-left", k === current && "bg-saffron-soft")}
            >
              <span className="w-7 shrink-0 text-right text-xs text-muted-foreground tabular-nums">{k + 1}</span>
              <span className="line-clamp-2 font-serif text-base leading-relaxed">{it.quote.vachno<=-501?<img className="h-full w-full object-contain" draggable={false} src={"/yogi-pages/"+it.quote.no+".webp"} alt={it.quote.text}/>:it.quote.text}</span>
            </button>
          </div>
        ))}
      </div>
      )}
    </DrawerContent>
  )
}

function ReorderRow({ item, n, current, onJump }: { item: Item; n: number; current: boolean; onJump: () => void }) {
  const controls = useDragControls()
  return (
    <Reorder.Item value={item} dragListener={false} dragControls={controls}
      whileDrag={{ scale: 1.02, boxShadow: "0 12px 28px -10px rgba(0,0,0,0.35)" }}
      className={cn("relative my-0.5 flex items-center gap-1 rounded-xl bg-popover", current && "bg-saffron-soft")}>
      <button onClick={onJump} className="press flex min-w-0 flex-1 items-baseline gap-3 px-3 py-3 text-left">
        <span className="w-7 shrink-0 text-right text-xs text-muted-foreground tabular-nums">{n + 1}</span>
        <span className="line-clamp-2 font-serif text-base leading-relaxed">{item.quote.text}</span>
      </button>
      <span onPointerDown={(e) => controls.start(e)} aria-label="ખેંચીને ક્રમ બદલો" className="grid size-11 shrink-0 cursor-grab touch-none place-items-center text-muted-foreground active:cursor-grabbing">
        <GripVertical className="size-4" />
      </span>
    </Reorder.Item>
  )
}

// Size the two waiting cards as well, before they slide into view.
function Passage({item}: {item:Item}) {
  const ref = useRef<HTMLDivElement>(null)
  const textSize = useTextSize()
  useLayoutEffect(() => {
    const body = ref.current
    const el = body?.parentElement
    if (!el || !body) return
    function measure() {
      if (!el || !body || !el.isConnected || !el.clientHeight) return
      // Same rule for every book: the largest text (34 → 17px) that fills at most 85% of the card, reference
      // included. The reader's A+/A− then multiplies that choice, up to a full card.
      const offset = el.scrollTop
      const ts = parseFloat(getComputedStyle(body).getPropertyValue("--ts")) || 1
      // Satsang Diksha's verse has the meaning's size (see .shlok). A size that would split one of its words is too big.
      const verse = body.querySelector<HTMLElement>(".shlok")
      const height = (px: number) => {
        body.style.fontSize = `${Math.min(px, el.clientWidth / 8)}px`
        return body.offsetHeight
      }
      const splits = () => {
        if (!verse) return false
        verse.style.overflowWrap = "normal"
        const wide = verse.scrollWidth > verse.clientWidth + 1
        verse.style.overflowWrap = ""
        return wide
      }
      // Brahmavidya: the handwriting leads, so the typed words stay at the smallest size (18 → 17px).
      const ink = !!body.querySelector(".ink")
      let low = 34, high = ink ? 36 : Math.floor(Math.min(34, el.clientWidth / 10) * 2) // in half pixels
      while (low < high) {
        const mid = Math.ceil((low + high) / 2)
        if (height(mid / 2) <= el.clientHeight * (ink ? 0.97 : 0.85) && !splits()) low = mid
        else high = mid - 1
      }
      // A+ enlarges only until the card is full (user, 2026-12-30), but never below the smallest size times A+:
      // someone who needs large text gets it on long quotes too, and those scroll.
      let px = low / 2 * ts
      const floor = Math.max(low / 2, 17 * ts)
      if (ts > 1) while (px > floor && height(px) > el.clientHeight * 0.98) px = Math.max(floor, px - 0.5)
      el.classList.toggle("scrolling-passage", height(px) > el.clientHeight + 1)
      el.scrollTop = offset
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    document.fonts.addEventListener("loadingdone",measure)
    return () => {
      observer.disconnect()
      document.fonts.removeEventListener("loadingdone",measure)
    }
  }, [item.quote.text, item.quote.shlok, textSize])
  return <div className="passage" ref={ref}>{item.quote.shlok && <Shlok text={item.quote.shlok} />}{item.quote.ink && <Ink vachno={item.quote.vachno} size={item.quote.ink} text={item.quote.text} />}<div className={cn("meaning", (item.quote.shlok || item.quote.ink) && "whitespace-pre-line")}>{item.quote.text}</div><VachRef item={item}/></div>
}
