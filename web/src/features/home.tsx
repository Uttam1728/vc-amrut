import { Niyam } from "./niyam"
import { ChevronLeft as BackIcon } from "lucide-react"
import { Fragment, useMemo, useEffect, useLayoutEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { Share, CalendarDays, ChevronLeft, ChevronRight, Dices, History, MessageSquareWarning, Search, Share2, Bookmark, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { GlassPanelLayer, GlassTile, Glassy } from "@/components/glass"
import type { Found } from "@/lib/search"
import { quoteCode } from "@/lib/quoteLinks"
import { type Item, type Quote, linkTo, nav, quoteKey, useGlass, readBook } from "@/lib/store"
import { type Data, TOPICS, TODAY, todays, SAVED, VACHS, vachRoute, vachNo, vachLabel, shortCode, type ByVach, vachCount, images, imageCredit, parts, L } from "@/lib/data"
import { HeaderButtons, BookSwitch } from "@/features/nav"
import { ReminderCard } from "@/features/reminder"
import { QuoteCard, DrawnCheck, FeedbackSheet } from "@/features/quote-card"

const appVersion = document.querySelector<HTMLMetaElement>('meta[name="app-version"]')?.content

export function Home({ data, byVach, unique, query, setQuery, topics, found, savedCount, yogi }: {
  data: Data; byVach: ByVach; unique: Item[]; query: string; setQuery: (q: string) => void
  yogi?:{daily:Item[];link:(it:Item)=>string;names:string[]}; topics: string[]; found: Found<Quote> | null; savedCount: number
}) {
  const q = query.trim()
  const todayList = yogi?.daily ?? todays(data)
  const lastYogi=yogi&&unique.find(it=>it.quote.vach===localStorage.ygLast)
  const browse=yogi?"/yogi-gita#topics":linkTo({t:TOPICS})
  const sv = !!yogi || readBook() === "sv"
  const img = images()
  const picks = useMemo(() => [...Object.keys(data)].sort(() => Math.random() - 0.5).slice(0, 4),[data])
  // six Vachanamruts to try — only ones with a few amrut bindu, so the deck isn't nearly empty
  const vachPicks=useMemo(() => [...byVach.keys()].filter((n) => vachCount(byVach, n) >= 3).sort(() => Math.random() - 0.5).slice(0, 6).sort((a, b) => a - b),[byVach])
  const [feedback, setFeedback] = useState(false)
  const last = new URLSearchParams(localStorage.getItem("last:"+readBook())??localStorage.getItem("last") ?? "")
  const lastTopic = last.get("t")
  const random = () => {
    const it = unique[Math.floor(Math.random() * unique.length)]
    if(yogi){location.assign(yogi.link(it)+"&fromList");return}
    const quotes = data[it.topic].find((s) => s.name === it.sub)!.quotes!
    nav({ t: it.topic, s: it.sub, q: quotes.findIndex((x) => quoteKey(x) === quoteKey(it.quote)) + 1 })
  }

  return (
    <div className="mx-auto max-w-5xl px-4 pb-10 md:px-10 md:py-10">
      {/* banner: the Vachanamrut being spoken / Gunatitanand Swami — tells a first-time reader what this is */}
      <header className={cn("relative -mx-4 overflow-hidden rounded-b-3xl md:mx-0 md:rounded-3xl", yogi?"bg-[#12344e]":sv && "bg-[linear-gradient(260deg,#3a1d0e_0%,#8a4a1c_45%,#e8a04a_100%)]")}>
        <img hidden={sv} src="/img/sabha.webp" alt="વચનામૃત" className="h-64 w-full object-cover object-[65%_35%] md:h-80" />
        <img hidden={!sv||!!yogi} src="/img/gunatitanand.webp" alt="અક્ષરબ્રહ્મ ગુણાતીતાનંદ સ્વામી" className="ml-auto h-64 w-auto max-w-[70%] object-cover object-[50%_20%] [mask-image:linear-gradient(to_left,black_45%,transparent_98%)] md:h-80" />
        <img hidden={!yogi} src="/yogi-cover.webp" alt="યોગીજી મહારાજ" className="ml-auto h-64 w-[84%] object-cover object-[30%_50%] [mask-image:linear-gradient(to_left,black_60%,transparent_100%)] md:h-80"/>
        <div className={cn("absolute inset-0", sv ? "bg-gradient-to-t from-black/45 to-transparent" : "bg-gradient-to-t from-black/80 via-black/25 to-transparent")} />
        <BookSwitch onImage className="absolute top-[calc(env(safe-area-inset-top,0px)+0.75rem)] left-3 md:hidden" />
        <div className="absolute right-2 top-[calc(env(safe-area-inset-top,0px)+0.5rem)] rounded-full bg-background/60 backdrop-blur-md md:hidden">
          <HeaderButtons themeOnly onImage />
        </div>
        <div className={cn("absolute bottom-2 md:bottom-6", sv ? "right-[38%] left-4 md:left-8" : "inset-x-4 md:inset-x-8")}>
          <p className="text-xs font-medium text-white/80">{new Date().toLocaleDateString("gu-IN", { weekday: "long", day: "numeric", month: "long" })}</p>
          <h1 className={cn("mt-1 tracking-tight text-white drop-shadow", sv ? "font-display text-4xl leading-tight md:text-6xl" : "font-serif text-3xl font-semibold md:text-5xl")}>{L().app}</h1>
          <p className="mt-1 hidden text-sm text-white/75 tabular-nums md:block">{Object.keys(data).length} વિષય · {unique.length} {L().unit}</p>
        </div>
      </header>

      {/* phone search (desktop has it in the sidebar) */}
      <div className="glow-header sticky top-0 z-10 -mx-4 px-4 pt-[calc(env(safe-area-inset-top,0px)+0.5rem)] pb-3 md:hidden">
        <div className="relative isolate">
          {query?<button className="absolute left-0 z-10 grid size-11 place-items-center" aria-label="શોધ બંધ કરો" onClick={()=>setQuery("")}><BackIcon className="size-5"/></button>:<Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />}
          <SearchInput value={query} onChange={setQuery} placeholder={yogi?"વિભાગ કે શબ્દ શોધો…":`વિષય કે ${L().one} શોધો… / English`} className="h-11 rounded-xl pl-9" />
        </div>
      </div>

      {!q && (
        <div className="enter">
          <InstallHint />
          <ReminderCard key={yogi ? "reminder-yg" : "reminder-" + readBook()} />
          {!sv && <Niyam byVach={byVach} />}
          {todayList.length > 0 && <TodayCarousel key={yogi?"yg":readBook()} items={todayList} />}

          <div className="mt-3 grid grid-cols-3 gap-2 md:mt-4 md:gap-3">
            {yogi ? <QuickLink href={lastYogi?yogi.link(lastYogi):browse} icon={<History className="size-[18px]" />} label={lastYogi?"આગળ વાંચો":"વાંચવાનું શરૂ કરો"} sub={lastYogi?.topic??"૬ વિભાગ"}/> : lastTopic && (lastTopic === SAVED || lastTopic === TODAY || vachNo(lastTopic) || lastTopic in data) ? (
              <QuickLink href={linkTo({ t: lastTopic, s: last.get("s") ?? undefined, q: Number(last.get("q")) || undefined })} icon={<History className="size-[18px]" />} label="આગળ વાંચો" sub={vachNo(lastTopic) ? vachLabel(vachNo(lastTopic))[0] : lastTopic.split(" · ")[0]} />
            ) : (
              <QuickLink href={browse} icon={<History className="size-[18px]" />} label="વાંચવાનું શરૂ કરો" sub={`${Object.keys(data).length} વિષય`} />
            )}
            <QuickLink onClick={random} icon={<Dices className="size-[18px]" />} label="આજે શું વાંચું?" sub={`એક ${L().one}`} />
            <QuickLink href={yogi?"/yogi-gita#saved":linkTo({ t: SAVED })} icon={<Bookmark className="size-[18px]" />} label="સાચવેલાં" sub={`${savedCount} ${L().unit}`} />
          </div>
        </div>
      )}

      {topics.length > 0 && (
        <>
          <h3 className="mt-10 mb-3 text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {yogi ? (q?"વિભાગો":"આજે વાંચવા જેવા વિભાગો") : q ? `વિષયો · ${topics.length}` : "આજે વાંચવા જેવા વિષયો"}
          </h3>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4 md:gap-3">
            {(q ? topics : picks).map((t, n) => (
              <GlassTile key={t}>
              <a href={yogi?"/yogi-gita?deck="+yogi.names.indexOf(t):linkTo({ t })} onClick={() => !yogi&&setQuery("")}
                style={{ animationDelay: `${Math.min(n * 12, 240)}ms` }}
                className="press enter flex min-h-20 flex-col justify-between gap-2 rounded-2xl border bg-card p-3.5 transition-colors duration-150 hover:border-saffron/40">
                <span className="text-base leading-snug font-medium">{t}</span>
                <span className="text-xs text-muted-foreground tabular-nums">{yogi?data[t][0].count:data[t].length} {yogi?"કાર્ડ":L().sub}</span>
              </a>
              </GlassTile>
            ))}
          </div>
          {!q && (
            <GlassTile>
            <a href={browse}
              className="press group mt-3 flex items-center justify-center gap-1.5 rounded-2xl border border-dashed py-3.5 text-sm font-medium text-saffron transition-colors duration-150 hover:border-saffron/50">
              {yogi?"બધા ૬ વિભાગો જુઓ":<>બધા {Object.keys(data).length} વિષયો જુઓ · Explore more</>}
              <ChevronRight className="size-4 transition-transform duration-200 ease-(--ease-out) group-hover:translate-x-0.5" />
            </a>
            </GlassTile>
          )}
        </>
      )}

      {!q && vachPicks.length > 0 && (
        <>
          <h3 className="mt-10 mb-3 text-xs font-medium tracking-wide text-muted-foreground uppercase">આજે વાંચવા જેવાં વચનામૃત</h3>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3">
            {vachPicks.map((n, k) => {
              const [full, , title] = vachLabel(n)
              return (
                <GlassTile key={n}>
                <a href={linkTo({ t: vachRoute(n) })} style={{ animationDelay: `${k * 12}ms` }}
                  className="press enter flex min-h-24 flex-col justify-between gap-2 rounded-2xl border bg-card p-3.5 transition-colors duration-150 hover:border-saffron/40">
                  <span>
                    <span className="block text-sm font-medium text-saffron">{shortCode(full)}</span>
                    <span className="mt-0.5 line-clamp-2 text-base leading-snug font-medium">{title}</span>
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">{vachCount(byVach, n)} અમૃત બિંદુ</span>
                </a>
                </GlassTile>
              )
            })}
          </div>
          <GlassTile>
          <a href={linkTo({ t: VACHS })}
            className="press group mt-3 flex items-center justify-center gap-1.5 rounded-2xl border border-dashed py-3.5 text-sm font-medium text-saffron transition-colors duration-150 hover:border-saffron/50">
            બધાં {parts().reduce((n, [, a, b]) => n + b - a + 1, 0)} {L().pages} જુઓ
            <ChevronRight className="size-4 transition-transform duration-200 ease-(--ease-out) group-hover:translate-x-0.5" />
          </a>
          </GlassTile>
        </>
      )}

      {found && found.subs.length > 0 && <SubResults key={q} subs={found.subs} onOpen={() => setQuery("")} />}
      {found && found.results.length > 0 && <SearchResults q={q} results={found.results} />}
      {q && !topics.length && !found?.subs.length && !found?.results.length && <p className="py-16 text-center text-sm text-muted-foreground">કંઈ મળ્યું નહીં</p>}

      {!q && (
        <section className="mt-12 overflow-hidden rounded-3xl border bg-card md:grid md:grid-cols-[2fr_3fr]">
          <img src={yogi?"/yogi-cover.webp":img.mahant.src} alt={yogi?"યોગીજી મહારાજ":img.mahant.alt} title={yogi?"અનિર્દેશ":imageCredit()} loading="lazy" className={cn("h-60 w-full object-cover md:h-full", yogi?"object-[50%_52%]":sv ? "object-[50%_15%]" : "object-[62%_35%]")} />
          <div className="card-glow p-5 md:p-8">
            <p className="text-xs font-medium tracking-wide text-saffron">{L().name} વિશે{!yogi&&" · About"}</p>
            {yogi ? (<>
              <h2 className="mt-2 font-serif text-2xl font-semibold tracking-tight">બ્રહ્મસ્વરૂપ યોગીજી મહારાજની યોગી ગીતા</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">યોગીજી મહારાજનો હસ્તલિખિત પત્ર, સૂનૃતના સાત મુદ્દા, મહેળાવમાં કરેલી પ્રાર્થના, જીવન ભાવના અને હૃદયની વાતો અહીં વાંચી શકો છો. નિવેદનમાં પ્રમુખસ્વામી મહારાજ અને યોગીજી મહારાજના આશીર્વાદ પત્રો છે.</p>
              <a className="mt-2 block text-sm text-saffron" href="https://www.anirdesh.com/yogi-gita/">મૂળ ગ્રંથ · અનિર્દેશ ↗</a>
            </>) : sv ? (<>
              <h2 className="mt-2 font-serif text-2xl font-semibold tracking-tight">અક્ષરબ્રહ્મ ગુણાતીતાનંદ સ્વામીની વાતો</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                ગુણાતીતાનંદ સ્વામીએ સત્સંગીઓને કરેલી વાતોનો સંગ્રહ એટલે સ્વામીની વાતો. અહીં તેનાં {parts().length} પ્રકરણની {unique.length} વાતો {Object.keys(data).length} વિષયોમાં ગોઠવેલી છે.
                લખાણ: anirdesh.com
              </p>
            </>) : (<>
              <h2 className="mt-2 font-serif text-2xl font-semibold tracking-tight">ભગવાન સ્વામિનારાયણની વાણી</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                સંવત ૧૮૭૬ થી ૧૮૮૬ (ઈ.સ. ૧૮૧૯–૧૮૨૯) દરમિયાન ગઢડા, સારંગપુર, કારિયાણી, લોયા, પંચાળા, વરતાલ, અમદાવાદ વગેરે સ્થળે
                ભગવાન સ્વામિનારાયણે આપેલા ૨૭૩ ઉપદેશો એટલે વચનામૃત. અહીં તેમાંથી {unique.length} અમૃત બિંદુ {Object.keys(data).length} વિષયોમાં ગોઠવેલાં છે.
              </p>
            </>)}
            <a href={browse}
              className="press mt-5 inline-flex items-center gap-1 rounded-full bg-saffron px-4 py-2 text-sm font-medium text-white">
              વાંચવાનું શરૂ કરો <ChevronRight className="size-4" />
            </a>
            <div className="mt-6 flex flex-wrap gap-2 border-t pt-4">
              <ShareAppButton />
              <Button variant="outline" className="press rounded-full" onClick={() => setFeedback(true)}>
                <MessageSquareWarning className="size-4" /> સૂચન / ભૂલ જણાવો
              </Button>
              {/* Only on a device where the owner has signed in; the page itself checks the sign-in (functions/api/admin.ts) */}
              {localStorage.getItem("admin") && (
                <a href="/api/admin" className="press inline-flex items-center rounded-full border border-saffron px-3 py-1 text-sm font-medium text-saffron">ઍડમિન</a>
              )}
            </div>
            {appVersion && (
              <p className="mt-4 select-text text-xs tabular-nums text-muted-foreground">
                ઍપની આવૃત્તિ <bdi dir="ltr">{appVersion}</bdi>
              </p>
            )}
            <FeedbackSheet open={feedback} onOpenChange={setFeedback} />

          </div>
        </section>
      )}
    </div>
  )
}

/** Search box with a ✕ that dissolves the text away (idea: transitions.dev "Input clear with dissolve"). */
export function SearchInput({ value, onChange, placeholder, className }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string }) {
  const [clearing, setClearing] = useState(false)
  const clear = () => {
    setClearing(true)
    setTimeout(() => (onChange(""), setClearing(false)), 150)
  }
  const glass = useGlass()
  return (
    <>
      {/* liquid glass: an <input> can't hold the glass layer, so a glass shape with its corners sits behind it */}
      {glass && (
        <span data-glass-host="" aria-hidden className={cn("pointer-events-none !absolute inset-0 -z-10", className?.match(/\brounded-\S+/)?.[0] ?? "rounded-lg")}>
          <GlassPanelLayer clear field />
        </span>
      )}
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} enterKeyHint="search"
        className={cn(className, "pr-9 transition-[opacity,filter] duration-(--duration-quick)", glass && "bg-transparent dark:bg-transparent", clearing && "opacity-0 blur-[3px]")} />
      <AnimatePresence>
        {value && !clearing && (
          <motion.button
            key="clear" type="button" aria-label="શોધ સાફ કરો · Clear" onClick={clear}
            initial={{ opacity: 0, scale: 0.6, filter: "blur(2px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, scale: 0.6, filter: "blur(2px)" }} transition={{ duration: 0.15, ease: [0.23, 1, 0.32, 1] }}
            className="absolute top-1/2 right-1.5 -mt-4 grid size-8 place-items-center rounded-full text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" />
          </motion.button>
        )}
      </AnimatePresence>
    </>
  )
}

/**
 * iPhone/iPad Safari only: one-time hint to "Add to Home Screen" — Safari's own bar can't be hidden from a web page,
 * but the installed app opens full screen. Hidden once dismissed, and never shown inside the installed app.
 */
function InstallHint() {
  const [show, setShow] = useState(() => {
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
    const installed = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone
    return ios && !installed && !localStorage.getItem("installHint")
  })
  if (!show) return null
  const close = () => (localStorage.setItem("installHint", "1"), setShow(false))
  return (
    <div className="mt-3 flex items-start gap-3 rounded-2xl border border-saffron/30 bg-saffron-soft p-3.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-saffron text-white"><Share className="size-4" /></span>
      <p className="min-w-0 flex-1 text-sm leading-relaxed">
        <span className="font-semibold">એપ તરીકે ઉમેરો</span> — નીચે <Share className="inline size-3.5 align-[-2px] text-saffron" /> Share દબાવો, પછી
        <span className="font-medium"> “Add to Home Screen”</span>. પછી આખી સ્ક્રીન પર ખૂલશે.
      </p>
      <button onClick={close} aria-label="બંધ કરો · Close" className="press -mt-1 -mr-1 grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground">
        <X className="size-4" />
      </button>
    </div>
  )
}

/** Share the app itself (not one quote): phone share sheet, or copy the link with a drawn ✓. */
export function ShareAppButton({ compact }: { compact?: boolean }) {
  const [copied, setCopied] = useState(false)
  const yg=location.pathname==="/yogi-gita"
  const url = location.origin+(yg?"/yogi-gita":"/")
  const text = yg?"બ્રહ્મસ્વરૂપ યોગીજી મહારાજની યોગી ગીતા વાંચો 🙏":"વચનામૃત અને સ્વામીની વાતોનાં અમૃત બિંદુ — વિષય પ્રમાણે વાંચો, સાચવો અને મિત્રોને મોકલો 🙏"
  const go = async () => {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) return void navigator.share({ title: yg?"યોગી ગીતા":"વચનામૃત અમૃત બિંદુ", text, url }).catch(() => {})
    await navigator.clipboard?.writeText(`${text}\n${url}`).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }
  const icon = (
    <span className="relative grid place-items-center">
      <Share2 className={cn("swap size-4", copied && "swap-out")} />
      <DrawnCheck on={copied} className="absolute size-4 text-saffron" />
    </span>
  )
  if (compact)
    return <button onClick={go} className="press inline-flex items-center gap-1.5 hover:text-foreground">{icon}{copied ? "લિંક કૉપિ થઈ" : "એપ શેર કરો"}</button>
  return (
    <Button variant="outline" onClick={go} className="press rounded-full">
      {icon} {copied ? "લિંક કૉપિ થઈ" : "મિત્રોને એપ મોકલો"}
    </Button>
  )
}

/**
 * Today's 5 on Home, swiped sideways (native scroll-snap: follows the finger, flings, works with a trackpad).
 * Endless: two copies sit at each end; when a swipe settles on a copy, we jump (instantly) to the real card.
 * One card per view on phones, two on desktop (with arrows). Tapping a card opens Today at that card.
 */
const CLONES = 2
export function TodayCarousel({ items }: { items: Item[] }) {
  const n = items.length
  const [at, setAt] = useState(0)
  const track = useRef<HTMLDivElement>(null)
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined)
  const slides = [...items.slice(-CLONES), ...items, ...items.slice(0, CLONES)] // [4,5, 1..5, 1,2]
  const step = () => (track.current?.firstElementChild as HTMLElement | null)?.offsetWidth || 1
  const jump = (pos: number) => track.current && (track.current.scrollLeft = pos * step())

  useLayoutEffect(() => void jump(CLONES), []) // start on the real first card
  const onScroll = () => {
    const el = track.current
    if (!el) return
    const pos = Math.round(el.scrollLeft / step())
    setAt((((pos - CLONES) % n) + n) % n)
    clearTimeout(settle.current)
    settle.current = setTimeout(() => { // once the swipe has stopped on a copy, swap to the real card
      const p = Math.round(el.scrollLeft / step())
      if (p < CLONES) jump(p + n)
      else if (p >= CLONES + n) jump(p - n)
    }, 120)
  }
  const go = (pos: number) => track.current?.scrollTo({ left: pos * step(), behavior: "smooth" })
  const posNow = () => Math.round((track.current?.scrollLeft ?? 0) / step())
  const date = new Date().toLocaleDateString("gu-IN", { day: "numeric", month: "long" })
  return (
    <div className="relative mt-3 md:mt-8">
      <div ref={track} onScroll={onScroll} aria-roledescription="carousel"
        className="-mx-4 flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] md:mx-0 [&::-webkit-scrollbar]:hidden">
        {slides.map((it, i) => {
          const k = (((i - CLONES) % n) + n) % n
          const copy = i < CLONES || i >= CLONES + n
          return (
            <div key={i} aria-hidden={copy || undefined} className="w-full shrink-0 snap-center px-4 md:w-1/2 md:snap-start md:px-1.5" aria-label={`${k + 1} / ${n}`}>
              <a href={it.quote.vachno<0?"/yogi-gita?deck=today&n="+k:linkTo({ t: TODAY, q: k + 1 })} tabIndex={copy ? -1 : undefined}
                className="card-glow crystal press group relative block h-full overflow-hidden rounded-3xl border bg-card p-5 pt-[5.5rem] md:p-7 md:pt-28">
                <img src={images().manuscript.src} alt="" aria-hidden className="absolute inset-x-0 top-0 h-20 w-full object-cover object-[50%_30%] opacity-90 dark:opacity-50 [mask-image:linear-gradient(to_bottom,black_40%,transparent)] md:h-24" />
                <p className="relative flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <CalendarDays className="size-3.5 text-saffron" /> {L().today} · {date}
                  <span className="ml-auto rounded-full bg-saffron-soft px-2 py-0.5 font-medium text-saffron tabular-nums">{k + 1} / {n}</span>
                </p>
                <blockquote className="mt-3 line-clamp-5 font-serif text-(length:--qs) leading-[1.9]">
                  {i === CLONES
                    ? it.quote.text.split(" ").map((w, j) => ( // words fade up one after another on the first card
                        <Fragment key={j}><span className="reveal-word" style={{ animationDelay: `${Math.min(j * 25, 700)}ms` }}>{w}</span> </Fragment>
                      ))
                    : it.quote.text}
                </blockquote>
                <p className="mt-3 flex items-center gap-1 text-xs text-muted-foreground">
                  <span className="truncate">{it.topic} › {it.sub} · {it.quote.vachno<0?it.quote.no:it.quote.vach}</span>
                  <ChevronRight className="size-3.5 shrink-0 transition-transform duration-200 ease-(--ease-out) group-hover:translate-x-0.5" />
                </p>
              </a>
            </div>
          )
        })}
      </div>
      {/* desktop arrows (no swipe with a mouse) — endless, so always available */}
      {[-1, 1].map((d) => (
        <Glassy key={d} className="!absolute !hidden !px-0 md:!grid">
        <button onClick={() => go(posNow() + d)} aria-label={d < 0 ? "પાછલું" : "આગલું"}
          className={cn("glass press absolute top-[calc(50%-0.75rem)] z-10 hidden size-10 -translate-y-1/2 place-items-center rounded-full md:grid",
            d < 0 ? "-left-5" : "-right-5")}>
          {d < 0 ? <ChevronLeft className="size-5" /> : <ChevronRight className="size-5" />}
        </button>
        </Glassy>
      ))}
      {/* dots: show where you are; tap to jump */}
      <div className="mt-2.5 flex justify-center gap-1.5">
        {items.map((_, k) => (
          <button key={k} onClick={() => go(k + CLONES)} aria-label={`${k + 1} / ${n}`}
            className={cn("h-1.5 rounded-full transition-[width,background-color] duration-200 ease-(--ease-out)", k === at ? "w-5 bg-saffron" : "w-1.5 bg-muted-foreground/30")} />
        ))}
      </div>
    </div>
  )
}

function QuickLink({ href, onClick, icon, label, sub }: { href?: string; onClick?: () => void; icon: React.ReactNode; label: string; sub: string }) {
  const cls = "press flex min-w-0 flex-col items-start gap-2 overflow-hidden rounded-2xl border bg-card p-3 text-left transition-colors duration-150 hover:border-foreground/20 md:flex-row md:items-center md:gap-3 md:p-4"
  const body = (
    <>
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-muted">{icon}</span>
      <span className="w-full min-w-0">
        <span className="block text-base leading-snug font-semibold">{label}</span>
        <span className="mt-0.5 block truncate text-xs leading-snug text-muted-foreground">{sub}</span>
      </span>
    </>
  )
  return <GlassTile>{href ? <a href={href} className={cls}>{body}</a> : <button onClick={onClick} className={cls}>{body}</button>}</GlassTile>
}

/** Subtopics whose name matches: a few, then all on tap, so the quotes below stay near. */
function SubResults({ subs, onOpen }: { subs: Found<Quote>["subs"]; onOpen: () => void }) {
  const [all, setAll] = useState(false)
  return (
    <div className="mt-10 max-w-2xl">
      <h3 className="mb-3 text-xs font-medium tracking-wide text-muted-foreground uppercase tabular-nums">{L().sub} · {subs.length}</h3>
      <div className="overflow-hidden rounded-2xl border bg-card">
        {(all ? subs : subs.slice(0, 5)).map(({ topic, sub }) => (
          <a key={`${topic}|${sub}`} href={linkTo({ t: topic, s: sub })} onClick={onOpen}
            className="press flex min-h-11 items-center gap-2 border-t px-3.5 py-2.5 first:border-t-0">
            <span className="min-w-0 flex-1">
              <span className="block text-base leading-snug font-medium">{sub}</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">{topic}</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
          </a>
        ))}
      </div>
      {!all && subs.length > 5 && (
        <Button variant="outline" className="press mt-3 w-full" onClick={() => setAll(true)}>બધા {subs.length} {L().sub} જુઓ</Button>
      )}
    </div>
  )
}

function SearchResults({ q, results }: { q: string; results: (Item & { where: string[] })[] }) {
  const [limit, setLimit] = useState(50)
  useEffect(() => setLimit(50), [q])
  const shown = results.slice(0, limit)
  return (
    <div className="mt-10 max-w-2xl">
      <h3 className="mb-4 text-xs font-medium tracking-wide text-muted-foreground uppercase tabular-nums">
        “{q}” · {results.length} {L().unit}
      </h3>
      <div className="space-y-3 md:space-y-4">
        {shown.map((r) => (
          <QuoteCard key={quoteKey(r.quote)} item={r} url={r.quote.vachno<0?location.origin+"/yogi-gita?deck="+r.quote.vach.split("-")[0]+"&n="+(r.quote.no-1):linkTo({ a: quoteCode(r.quote) })} where={r.where} q={q} />
        ))}
      </div>
      {results.length > limit && (
        <Button variant="outline" className="press mt-8 w-full" onClick={() => setLimit(limit + 50)}>
          વધુ બતાવો · {results.length - limit} બાકી
        </Button>
      )}
    </div>
  )
}

// ── Mobile flashcard deck ────────────────────────────────────────────────────
