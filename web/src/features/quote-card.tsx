import {LetterShare} from "../letter"
import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { Maximize2, BookOpen, Check, ArrowUpRight, Copy, Heart, ImageIcon, MessageSquareWarning, ListChecks, ListPlus, MessageCircle, Plus, Send, Share2, Trash2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { NoGlass } from "@/components/glass"
import { splitAt } from "@/lib/search"
import { vatoCards } from "@/lib/vatoShare"
import { portraitCards } from "@/lib/portraitShare"
import { quoteCards } from "@/lib/shareCard"
import { type Item, createList, deleteList, inList, linkTo, isSaved, quoteKey, shareTargets, shareNote, toggleInList, toggleSaved, useLists, useSaved } from "@/lib/store"
import { guDigits, FAV, vachRoute, refName, titles, vachUrl, isSV } from "@/lib/data"

/** Which Vachanamrut a quote is from — shown on top of every card; tap to read it in full. */
export function VachRef({ item, sub }: { item: Item; sub?: string }) {
  if(item.quote.vachno<=-501)return <div className="flex items-center justify-between">
    <span className="text-sm font-semibold text-saffron">પાનું {guDigits(item.quote.no)} <span className="font-normal text-muted-foreground">/ ૧૫</span></span>
    <button className="flex min-h-11 items-center gap-2 text-sm" onClick={()=>window.dispatchEvent(new CustomEvent("letter",{detail:item.quote.no}))}><Maximize2 className="size-4"/>મોટું જુઓ</button>
  </div>
  return (
    <div className="mb-4">
      {/* opens every amrut bindu from this Vachanamrut */}
      <a href={item.quote.vachno<0?vachUrl(item.quote.vachno):linkTo({ t: vachRoute(item.quote.vachno) })}
        className="press text-sm leading-snug font-semibold tracking-tight text-saffron">
        {refName(item.quote)}
        {titles[item.quote.vachno] && <span className="font-normal text-muted-foreground"> · {titles[item.quote.vachno]}</span>}
      </a>
      {sub && <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{sub}</p>}
    </div>
  )
}

export function QuoteCard({ id, item, url, flash, where, q }: { id?: string; item: Item; url: string; flash?: boolean; where?: string[]; q?: string }) {
  const [burst, setBurst] = useState(0)
  const lastTap = useRef(0)
  // Two taps/clicks within 320 ms = like (mouse, touch and pen alike). Adds to favorites, never removes.
  const tap = (e: React.MouseEvent) => {
    if ((e.target as Element).closest("button,a")) return
    const now = Date.now()
    if (now - lastTap.current > 320) return void (lastTap.current = now)
    lastTap.current = 0
    window.getSelection()?.removeAllRanges() // a double-click would otherwise select a word
    if (!isSaved(item)) toggleSaved(item)
    setBurst((b) => b + 1)
    navigator.vibrate?.(10)
  }
  return (
    <figure
      id={id}
      onClick={tap}
      className={cn(
        "card-glow crystal relative scroll-mt-28 rounded-xl border bg-card p-6 transition-[border-color,box-shadow] duration-500 hover:border-foreground/15",
        flash && "border-foreground/30 shadow-[0_0_0_4px_color-mix(in_oklch,var(--foreground)_8%,transparent)]",
      )}
    >
      <VachRef item={item} sub={where?.join("  ·  ")} />
      <blockquote className="font-serif text-(length:--qs) leading-[1.95] text-card-foreground">
        {item.quote.vachno<=-501?<button onClick={()=>window.dispatchEvent(new CustomEvent("letter",{detail:item.quote.no}))}><img src={"/yogi-pages/"+item.quote.no+".webp"} alt={item.quote.text}/></button>:q ? <Highlight text={item.quote.text} q={q} /> : item.quote.text}
      </blockquote>
      <figcaption className="mt-4">
        <QuoteActions item={item} url={url} />
      </figcaption>
      {burst > 0 && (
        <motion.div key={burst} aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center"
          initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: [0, 1, 1, 0], scale: [0.4, 1.15, 1, 1.1] }}
          transition={{ duration: 0.85, times: [0, 0.25, 0.65, 1], ease: "easeOut" }}>
          <Heart className="size-20 fill-rose-500 text-rose-500 drop-shadow-[0_8px_24px_rgba(244,63,94,0.45)]" />
        </motion.div>
      )}
    </figure>
  )
}

function ReadButton({item, advance}: {item: Item; advance?: () => void}) {
  const key = "read:"+quoteKey(item.quote)
  const [count,setCount] = useState(()=>Number(localStorage.getItem(key) || 0))
  const [confirmed,setConfirmed] = useState(false)
  const cancel = useRef<() => void>(()=>{})
  useEffect(()=>()=>cancel.current(),[])
  const save = (n:number)=>{
    if(n) localStorage.setItem(key,String(n))
    else localStorage.removeItem(key)
    setCount(n)
  }
  function mark(){
    if(confirmed) return
    save(count+1)
    setConfirmed(true)
    const events = new AbortController()
    const timer = window.setTimeout(()=>{
      cancel.current()
      if(!document.hidden) advance?.()
    },1500)
    cancel.current=()=>{
      clearTimeout(timer)
      events.abort()
      setConfirmed(false)
    }
    for(const type of ["pointerdown","keydown","visibilitychange","hashchange","pagehide"])
      window.addEventListener(type,e=>{
        if(e.target instanceof Element && e.target.closest('[data-read-control]')) return
        cancel.current()
      },{capture:true,signal:events.signal})
  }
  const label = count ? guDigits(count)+" વાર વાંચ્યું · ફરી વાંચ્યું" : "મેં વાંચ્યું"
  return <button data-read-control="" type="button" className="relative grid size-10 shrink-0 place-items-center" aria-label={label} title={label}
    disabled={confirmed} onClick={mark} onContextMenu={e=>{
      e.preventDefault()
      if(count && confirm("છેલ્લી નોંધ રદ કરવી છે?")) save(count-1)
    }}>
    {confirmed ? <Check className="size-8 rounded-full bg-green-700 p-1.5 text-white"/> :
      <BookOpen className={cn("size-[18px] text-muted-foreground",count>0 && "fill-green-600 text-green-600 dark:fill-green-400 dark:text-green-400")}/>}
    {count>0 && <span aria-live="polite" className="absolute top-0 right-0 min-w-4 rounded-full bg-green-800 px-0.5 text-[11px] leading-4 text-white">{guDigits(count)}</span>}
  </button>
}

export function QuoteActions({ item, url, advance }: { item: Item; url: string; advance?: () => void }) {
  const [report, setReport] = useState(false)
  const saved = useSaved()
  const on = saved.some((s) => quoteKey(s.quote) === quoteKey(item.quote))
  return (
    // Card buttons move with the swiped card: no glass (tried `live` too — edges still tear, and it repaints every frame).
    <NoGlass value>
    <div className="-ml-2 flex items-center gap-0.5">
      <Button variant="ghost" size="icon" className="press size-10 text-muted-foreground" aria-pressed={on}
        aria-label={on ? "પસંદગીમાંથી દૂર કરો" : "પસંદગીમાં ઉમેરો"} data-tip={on ? "પસંદગીમાંથી દૂર કરો" : "પસંદગીમાં ઉમેરો"} onClick={() => toggleSaved(item)}>
        <motion.span className="relative grid place-items-center" initial={false} animate={{ scale: on ? [1, 1.35, 0.92, 1] : 1 }} transition={{ duration: 0.45, ease: "easeOut" }}>
          <Heart className={cn("size-[18px] transition-[color,fill] duration-150", on && "fill-rose-500 text-rose-500")} />
          <AnimatePresence initial={false}>
            {on && (
              <motion.span key="ring" aria-hidden className="absolute inset-[-6px] rounded-full border-2 border-rose-500"
                initial={{ scale: 0.4, opacity: 0.7 }} animate={{ scale: 1.5, opacity: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.5, ease: "easeOut" }} />
            )}
          </AnimatePresence>
        </motion.span>
      </Button>
      <ListMenu item={item} />
      {item.quote.vachno<=-501?<LetterShare n={item.quote.no}/>:<ShareMenu key={quoteKey(item.quote)} item={item} url={url} onReport={() => setReport(true)} />}
      <ReadButton key={quoteKey(item.quote)} item={item} advance={advance} />
      <FeedbackSheet open={report} onOpenChange={setReport} item={item} />
      <span className="flex-1" />
      {/* a Swamini Vato card already holds the whole vat */}
      {item.quote.vachno > -501 && !isSV(item.quote.vachno) && <Badge
        variant="outline"
        render={<a href={vachUrl(item.quote.vachno)} target={item.quote.vachno<0?"_self":"_blank"} rel={item.quote.vachno<0?undefined:"noreferrer"} />}
        className="press h-7 gap-1 px-2.5 font-normal text-muted-foreground hover:text-foreground"
      >
        પૂરું વાંચો
        <ArrowUpRight className="size-3 opacity-60" />
      </Badge>}
    </div>
    </NoGlass>
  )
}

/** ✓ that draws its stroke in (idea: transitions.dev "Success check"). */
export function DrawnCheck({ on, className }: { on: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <motion.path d="M5 12.5l4.5 4.5L19 7.5" initial={false}
        animate={{ pathLength: on ? 1 : 0, opacity: on ? 1 : 0 }} transition={{ duration: on ? 0.3 : 0.15, ease: [0.23, 1, 0.32, 1] }} />
    </svg>
  )
}

const menuRow = "press flex w-full items-center gap-3 rounded-md px-2 py-2 text-left text-sm hover:bg-muted"
const brand = {
  WhatsApp: ["bg-[#25D366]", <MessageCircle key="w" className="size-3.5" />],
  Telegram: ["bg-[#229ED9]", <Send key="t" className="size-3.5 -translate-x-px" />],
  X: ["bg-black ring-1 ring-white/20", <span key="x" className="text-[0.8125rem] leading-none font-semibold">𝕏</span>],
} as const

/** Can this browser hand a picture to the share sheet (phones on https)? Checked once. */
const canShareFiles = (() => {
  try { return !!navigator.canShare?.({ files: [new File([""], "x.jpg", { type: "image/jpeg" })] }) } catch { return false }
})()

/**
 * Every option sends the picture card + a short note with the link.
 * Phones: the share sheet with the picture attached (WhatsApp/Telegram/X links can't carry images).
 * Desktop: picture copied to the clipboard, and the app opens with the note filled in — paste with ⌘V / Ctrl+V.
 */
function ShareMenu({ item, url: viewUrl, onReport }: { item: Item; url: string; onReport: () => void }) {
  const [open, setOpen] = useState(false)
  const [done, setDone] = useState<string | null>(null)
  useEffect(() => {
    if (!done) return
    const t = setTimeout(() => (setDone(null), setOpen(false)), 1600)
    return () => clearTimeout(t)
  }, [done])

  const yg=item.quote.vachno<0, sv = isSV(item.quote.vachno)
  // The link opens the quote's own book, not the one on screen: Saved's "બધાં" and lists mix both books.
  const url = (() => {
    if (yg) return location.origin + "/yogi-gita?deck=" + item.quote.vach.split("-")[0] + "&n=" + (item.quote.no - 1)
    const u = new URL(viewUrl), p = new URLSearchParams(u.hash.slice(1))
    if (sv) p.set("b", "sv")
    else p.delete("b")
    u.hash = p.toString()
    return u.href
  })()
  const vatoImages = (type: string, firstOnly = false) =>
    vatoCards(item.quote.text, item.topic, item.quote.vach, type, firstOnly)
  const cards = (type: "image/jpeg" | "image/png" = "image/jpeg") => {
    if (sv) return vatoImages(type).then(result => result.files)
    const o = {
      text: item.quote.text, reference: refName(item.quote), title: titles[item.quote.vachno],
      topic: `${item.topic} › ${item.sub}`, app: "વચનામૃત અમૃત બિંદુ", site: location.host, type,
      book: "વચનામૃત", portrait: "/img/maharaj.webp",
      theme: document.documentElement.classList.contains("dark") ? ("dark" as const) : ("light" as const),
    }
    if (!yg) return quoteCards(o)
    const label = o.reference.replace(/^યોગી ગીતા · /, "").replace(/ ([૦-૯]+)$/, " · $1")
    const author = item.quote.vach === "4-0" ? "પ્રમુખસ્વામી મહારાજ" : "બ્રહ્મસ્વરૂપ યોગીજી મહારાજ"
    return portraitCards(o.text, label, author, "/yogi-cover.webp", type)
  }
  const name = yg ? "yogi-gita-"+item.quote.vach : sv ? `swamini-vato-${item.quote.vachno}` : `vachanamrut-${item.quote.vachno}`
  // Draw the picture as soon as the menu opens: Safari only allows the share sheet right after a tap,
  // so it must be ready by the time WhatsApp/Telegram/X is tapped.
  const ready = useRef<Promise<Blob[]> | null>(null)
  useEffect(() => {
    if (!open) ready.current = null
    else if (canShareFiles && !ready.current) ready.current = cards()
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const download = async () => {
    const all = await (ready.current ??= cards())
    all.forEach((b, k) => {
      const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(b), download: all.length > 1 ? `${name}-${k + 1}.jpg` : `${name}.jpg` })
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 2000)
    })
    setDone(all.length > 1 ? `${all.length} ચિત્રો ડાઉનલોડ થયાં` : "ચિત્ર ડાઉનલોડ થયું")
  }
  // Must start inside the click (browsers require it): the picture is drawn while the clipboard waits for it.
  const copyImage = () => {
    // Browsers only allow copying pictures on https (or localhost); elsewhere save it instead and say why.
    if (!(isSecureContext && "ClipboardItem" in window && navigator.clipboard?.write))
      return void download().then(() => setDone("આ સરનામે કૉપિની મંજૂરી નથી (https જોઈએ) · ચિત્ર ડાઉનલોડ કર્યું"))
    const images = sv ? vatoImages("image/png", true) : cards("image/png").then(files => ({ files, count: files.length }))
    navigator.clipboard.write([new ClipboardItem({ "image/png": images.then(result => result.files[0]) })])
      .then(async () => {
        const { count } = await images
        setDone(count > 1 ? "પહેલું ચિત્ર કૉપિ થયું. બધાં ચિત્રો માટે ડાઉનલોડ કરો." : "ચિત્ર કૉપિ થયું · ⌘V / Ctrl+V થી પેસ્ટ કરો")
      }, () => download())
  }
  const sendTo = async (href: string) => {
    if (canShareFiles) {
      // Phones: picture + note go through the share sheet (apps can't be opened with a picture directly).
      // Some apps (WhatsApp on iPhone) drop the text when a picture is attached — keep it on the clipboard too.
      const note = `${shareNote(item.topic, sv, yg)} ${url}`
      navigator.clipboard?.writeText(note).catch(() => {})
      const all = await (ready.current ??= cards())
      const files = all.map((b, k) => new File([b], all.length > 1 ? `${name}-${k + 1}.jpg` : `${name}.jpg`, { type: "image/jpeg" }))
      if (!navigator.canShare?.({ files })) return download()
      try {
        await navigator.share({ files, text: note })
      } catch (error) {
        if ((error as Error).name !== "AbortError") return download()
      }
      return setOpen(false)
    }
    copyImage()
    window.open(href, "_blank", "noopener")
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="ghost" size="icon" className="press size-10 text-muted-foreground" aria-label="શેર કરો" data-tip="શેર કરો · Share" />}>
        <Share2 className="size-[18px]" />
      </PopoverTrigger>
      <PopoverContent align="start" side="top" initialFocus={false} className="w-60 gap-0 p-1.5">
        <p className="px-2 pt-1 pb-1.5 text-xs text-muted-foreground">ચિત્ર સાથે મોકલો{!yg && " · Share as picture"}</p>
        {Object.entries(shareTargets(item.topic, url, sv, yg)).map(([app, href]) => {
          const [bg, icon] = brand[app as keyof typeof brand]
          return (
            <button key={app} className={menuRow} onClick={() => sendTo(href)}>
              <span className={cn("grid size-7 place-items-center rounded-full text-white", bg)}>{icon}</span>
              {app}
            </button>
          )
        })}
        <button className={menuRow} onClick={copyImage}>
          <span className="relative grid size-7 place-items-center rounded-full bg-muted">
            <Copy className={cn("swap size-3.5", done && "swap-out")} />
            <DrawnCheck on={!!done} className="absolute size-3.5 text-saffron" />
          </span>
          ચિત્ર કૉપિ કરો{!yg && " · Copy"}
        </button>
        <button className={menuRow} onClick={download}>
          <span className="grid size-7 place-items-center rounded-full bg-muted"><ImageIcon className="size-3.5" /></span>
          ડાઉનલોડ{!yg && " · Download"}
        </button>
        <div className="my-1 border-t" />
        <button className={menuRow} onClick={() => (setOpen(false), onReport())}>
          <span className="grid size-7 place-items-center rounded-full bg-muted"><MessageSquareWarning className="size-3.5" /></span>
          ભૂલ જણાવો{!yg && " · Report"}
        </button>
        <p aria-live="polite" className={cn("px-2 pt-1 text-xs text-saffron transition-opacity duration-150", !done && "h-0 opacity-0")}>{done}</p>
      </PopoverContent>
    </Popover>
  )
}

const KINDS = [["mistake", "ભૂલ"], ["suggestion", "સૂચન"], ["other", "અન્ય"]] as const

/**
 * Feedback form in a bottom sheet → POST /api/feedback (Cloudflare Pages Function) → D1 table `feedback`.
 * Opened from a card it carries that amrut bindu, so a reported mistake points straight at the quote.
 */
export function FeedbackSheet({ open, onOpenChange, item }: { open: boolean; onOpenChange: (o: boolean) => void; item?: Item }) {
  const [kind, setKind] = useState<string>(item ? "mistake" : "suggestion")
  const [message, setMessage] = useState("")
  const [name, setName] = useState("")
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle")
  const quote = item && `${item.quote.vach} · ${item.topic} › ${item.sub} · “${item.quote.text.slice(0, 80)}…”`
  useEffect(() => {
    if (open) setState("idle")
  }, [open])

  const send = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setState("sending")
    const website = (e.currentTarget.elements.namedItem("website") as HTMLInputElement).value
    try {
      const r = await fetch("/api/feedback", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, message, name, quote, page: location.href, website }),
      })
      if (!r.ok) throw new Error(String(r.status))
      setState("sent")
      setMessage("")
      setTimeout(() => onOpenChange(false), 1600)
    } catch {
      setState("error")
    }
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle>
      <DrawerContent className="pb-[env(safe-area-inset-bottom,0px)] md:mx-auto md:max-w-lg">
        <DrawerHeader className="text-left">
          <DrawerTitle>{item ? "ભૂલ કે સૂચન જણાવો" : "સૂચન / ભૂલ જણાવો · Feedback"}</DrawerTitle>
        </DrawerHeader>
        {state === "sent" ? (
          <div className="grid place-items-center gap-3 px-4 pt-6 pb-12 text-center">
            <span className="grid size-14 place-items-center rounded-full bg-saffron-soft text-saffron"><DrawnCheck on className="size-7" /></span>
            <p className="text-lg font-semibold">આભાર! 🙏</p>
            <p className="text-sm text-muted-foreground">તમારો સંદેશો મળી ગયો છે.</p>
          </div>
        ) : (
          <form onSubmit={send} className="space-y-4 px-4 pt-2 pb-6">
            {quote && <p className="rounded-xl bg-muted px-3 py-2 text-xs leading-relaxed text-muted-foreground">{quote}</p>}
            <div className="flex gap-2" role="radiogroup" aria-label="પ્રકાર">
              {KINDS.map(([k, label]) => (
                <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
                  className={cn("press rounded-full border px-4 py-1.5 text-sm transition-colors duration-150",
                    kind === k ? "border-saffron bg-saffron-soft font-medium text-foreground" : "text-muted-foreground")}>
                  {label}
                </button>
              ))}
            </div>
            <Textarea value={message} onChange={(e) => setMessage(e.target.value)} required minLength={3} maxLength={2000} rows={4}
              placeholder={kind === "mistake" ? "શું ખોટું લાગે છે? (દા.ત. વચનામૃતનો નંબર, શબ્દ…)" : "તમારો સંદેશો લખો…"} className="text-base" />
            <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} placeholder="તમારું નામ (મરજિયાત)" className="h-11" />
            {/* honeypot — hidden from people, bots fill it */}
            <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
            {state === "error" && <p className="text-sm text-destructive">મોકલી ન શકાયું — ઇન્ટરનેટ તપાસીને ફરી પ્રયાસ કરો.</p>}
            <Button type="submit" disabled={state === "sending" || message.trim().length < 3} className="press h-11 w-full rounded-xl bg-saffron text-white hover:bg-saffron/90">
              {state === "sending" ? "મોકલાય છે…" : "મોકલો · Send"}
            </Button>
          </form>
        )}
      </DrawerContent>
    </Drawer>
  )
}

/** Add a quote to the student's own lists (like playlists) — or start a new one right here. */
function ListMenu({ item }: { item: Item }) {
  const lists = useLists()
  const [confirming, setConfirming] = useState<string | null>(null)
  const [name, setName] = useState("")
  const inAny = lists.some((l) => inList(l, item))
  const add = (e: React.FormEvent) => {
    e.preventDefault()
    const n = name.trim()
    if (!n || n === FAV) return
    createList(n)
    toggleInList(n, item)
    setName("")
  }
  return (
    <Popover onOpenChange={(o) => o || setConfirming(null)}>
      <PopoverTrigger render={<Button variant="ghost" size="icon" className={cn("press size-10", inAny ? "text-foreground" : "text-muted-foreground")} aria-label="યાદીમાં ઉમેરો" data-tip="યાદીમાં ઉમેરો · Add to list" />}>
        {inAny ? <ListChecks className="size-[18px]" /> : <ListPlus className="size-[18px]" />}
      </PopoverTrigger>
      <PopoverContent align="start" side="top" initialFocus={false} className="w-64 gap-1 p-1.5">
        <p className="px-2 pt-1.5 pb-1 text-xs font-medium text-muted-foreground">મારી યાદીઓ · My lists</p>
        <div className="max-h-56 overflow-y-auto">
          {lists.map((l) => {
            const on = inList(l, item)
            // Deleting asks inside the menu (not the browser's own pop-up): the row turns into "delete? no / yes".
            if (confirming === l.name)
              return (
                <div key={l.name} className="flex items-center gap-1.5 rounded-md bg-muted/70 py-1 pr-1 pl-2">
                  <span className="min-w-0 flex-1 truncate text-sm">“{l.name}” કાઢી નાખવી?</span>
                  <Button variant="ghost" className="press h-8 px-2.5 text-sm" onClick={() => setConfirming(null)}>ના</Button>
                  <Button className="press h-8 bg-saffron px-3 text-sm text-white hover:bg-saffron/90"
                    onClick={() => (deleteList(l.name), setConfirming(null))}>કાઢો</Button>
                </div>
              )
            return (
              <div key={l.name} className="group flex items-center">
                <button className={cn(menuRow, "flex-1")} onClick={() => toggleInList(l.name, item)} aria-pressed={on}>
                  <span className={cn("grid size-5 shrink-0 place-items-center rounded-md border transition-colors duration-150", on && "border-saffron bg-saffron text-white")}>
                    <DrawnCheck on={on} className="size-3.5" />
                  </span>
                  <span className="flex-1 truncate">{l.name}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">{l.items.length}</span>
                </button>
                <Button variant="ghost" size="icon" className="press size-8 text-muted-foreground" aria-label={`“${l.name}” યાદી કાઢી નાખો`}
                  onClick={() => setConfirming(l.name)}>
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            )
          })}
          {!lists.length && <p className="px-2 pb-2 text-xs leading-relaxed text-muted-foreground">YouTube playlist જેવી તમારી પોતાની યાદી બનાવો.</p>}
        </div>
        <form onSubmit={add} className="flex gap-1.5 border-t p-1 pt-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="નવી યાદી — દા.ત. પરીક્ષા" className="h-9" enterKeyHint="done" />
          <Button type="submit" size="icon" className="press size-9 shrink-0" disabled={!name.trim()} aria-label="યાદી બનાવો">
            <Plus className="size-4" />
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  )
}

function Highlight({ text, q }: { text: string; q: string }) {
  return splitAt(text, q).map((p, i) => (i % 2 ? <mark key={i} className="rounded-sm bg-saffron-soft px-0.5 text-inherit">{p}</mark> : <span key={i}>{p}</span>))
}

// ── Home ─────────────────────────────────────────────────────────────────────
