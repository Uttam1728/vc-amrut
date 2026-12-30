import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer"
import { ShareMenu } from "./quote-card"
import { useSaved, toggleSaved, useTextSize } from "@/lib/store"
import { refName,guDigits,onThisDay } from "@/lib/data"
import { writtenOn } from "@/lib/brahmavidya"
import { Sunrise } from "lucide-react"
import { Niyam } from "./niyam"
import { ChevronLeft as BackIcon } from "lucide-react"
import { useMemo, useEffect, useLayoutEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { Share, ChevronLeft, ChevronRight, History, MessageSquareWarning, Search, Share2, Bookmark, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { GlassPanelLayer, GlassTile } from "@/components/glass"
import type { Found } from "@/lib/search"
import { quoteCode } from "@/lib/quoteLinks"
import { type Item, type Quote, linkTo, quoteKey, useGlass, readBook } from "@/lib/store"
import { type Data, TOPICS, TODAY, todays, SAVED, VACHS, vachRoute, vachNo, vachLabel, shortCode, type ByVach, vachCount, images, imageCredit, parts, L } from "@/lib/data"
import { HeaderButtons, BookSwitch } from "@/features/nav"
import { ReminderCard } from "@/features/reminder"
import { QuoteCard, DrawnCheck, FeedbackSheet, Shlok } from "@/features/quote-card"
import { Ink, Portrait, isFace } from "@/features/portrait"

const appVersion = document.querySelector<HTMLMetaElement>('meta[name="app-version"]')?.content

export function Home({ data, byVach, unique, query, setQuery, topics, found, yogi }: {
  data: Data; byVach: ByVach; unique: Item[]; query: string; setQuery: (q: string) => void
  yogi?:{daily:Item[];link:(it:Item)=>string;names:string[]}; topics: string[]; found: Found<Quote> | null; savedCount: number
}) {
  const q = query.trim()
  const todayList = yogi?.daily ?? todays(data)
  const lastYogi=yogi&&unique.find(it=>it.quote.vach===localStorage.ygLast)
  const browse=yogi?"/yogi-gita#topics":linkTo({t:readBook()==="bv"?VACHS:TOPICS})
  const book = yogi ? "yg" : readBook(), sv = book !== "vach" // sv: a portrait on the banner instead of the painting
  const topicWord = book === "bv" ? "વર્ષ" : "વિષય"
  const img = images()
  const picks = useMemo(() => [...Object.keys(data)].sort(() => Math.random() - 0.5).slice(0, 4),[data])
  // six Vachanamruts to try — only ones with a few amrut bindu, so the deck isn't nearly empty
  const vachPicks=useMemo(() => [...byVach.keys()].filter((n) => vachCount(byVach, n) >= 3).sort(() => Math.random() - 0.5).slice(0, 6).sort((a, b) => a - b),[byVach])
  const [more,setMore]=useState(false)
  const [feedback, setFeedback] = useState(false)
  const last = new URLSearchParams(localStorage.getItem("last:"+readBook())??localStorage.getItem("last") ?? "")
  const lastTopic = last.get("t")
  return (
    <div data-edition={book} data-search={!!q} className="newhome mx-auto max-w-5xl px-4 pb-10 md:px-10 md:py-10">
      {/* banner: the Vachanamrut being spoken / Gunatitanand Swami — tells a first-time reader what this is */}
      <header className={cn("relative -mx-4 overflow-hidden rounded-b-3xl md:mx-0 md:rounded-3xl", sv && "book-band", {
        vach: "", yg: "bg-gradient-to-r from-[#00527a] to-[#128dc5]", sv: "bg-gradient-to-r from-[#5d431f] to-[#86612f]",
        sd: "bg-gradient-to-r from-[#7a2a24] to-[#d41f45] to-43%", bv: "bg-gradient-to-r from-[#0f4746] to-[#2f8481]" }[book])}>
        {!sv && <img src="/img/sabha.webp" alt="વચનામૃત" className="h-52 w-full object-cover object-[65%_35%] md:h-80" />}
        {sv && <div className="band relative h-52 md:h-80">{isFace(book) ? <Portrait book={book} banner /> :
          <img src="/img/diksha-title.webp" alt="સત્સંગ દીક્ષા" className="absolute right-0 bottom-0 max-w-none" style={{ height: "auto", minHeight: 0, width: "min(56%, 24rem)" }} />}</div>}
        <div className={cn("absolute inset-0", sv ? "bg-gradient-to-t from-black/45 to-transparent" : "bg-gradient-to-t from-black/80 via-black/25 to-transparent")} />
        {/* side by side, so neither ever covers a face */}
        <div className="absolute top-[calc(env(safe-area-inset-top,0px)+0.75rem)] left-3 flex items-center gap-1.5 md:hidden">
          <BookSwitch onImage />
          <div className="rounded-full bg-black/60 backdrop-blur-md [&_button]:text-white"><HeaderButtons themeOnly onImage /></div>
        </div>
        <div className={cn("absolute bottom-2 md:bottom-6", sv ? "right-[38%] left-4 md:left-8" : "inset-x-4 md:inset-x-8")}>
          <p className="text-xs font-medium text-white/80">{new Date().toLocaleDateString("gu-IN-u-nu-gujr", { weekday: "long", day: "numeric", month: "long" })}</p>
          <h1 className={cn("mt-1 tracking-tight text-white drop-shadow", book === "bv" ? "font-display text-[1.7rem] leading-tight whitespace-nowrap md:text-6xl" : sv ? "font-display text-4xl leading-tight md:text-6xl" : "font-serif text-3xl font-semibold md:text-5xl")}>{L().name}</h1>
          <p className="mt-1 hidden text-sm text-white/75 tabular-nums md:block">{guDigits(Object.keys(data).length)} {topicWord} · {guDigits(unique.length)} {L().unit}</p>
        </div>
      </header>

      {/* phone search (desktop has it in the sidebar) */}
      <div className="home-search relative mt-2 z-10 pb-1 md:hidden">
        <div className="relative isolate">
          {query?<button className="absolute left-0 z-10 grid size-11 place-items-center" aria-label="શોધ બંધ કરો" onClick={()=>setQuery("")}><BackIcon className="size-5"/></button>:<Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />}
          <SearchInput value={query} onChange={setQuery} placeholder={yogi?"વિભાગ કે શબ્દ શોધો…":`${topicWord} કે ${L().one} શોધો…`} className="h-11 rounded-xl pl-9" />
        </div>
      </div>

      {!q && (
        <div className="home-lead enter">



          {todayList.length > 0 && <TodayCarousel key={yogi?"yg":readBook()} items={todayList} />}

          {!sv && <Niyam byVach={byVach} />}
          <div className="resume-link mt-3 grid gap-2">
            {yogi ? <QuickLink href={lastYogi?yogi.link(lastYogi):browse} icon={<History className="size-[18px]" />} label={lastYogi?"આગળ વાંચો":"વાંચવાનું શરૂ કરો"} sub={lastYogi?.topic??"૬ વિભાગ"}/> : lastTopic && (lastTopic === SAVED || lastTopic === TODAY || vachNo(lastTopic) || lastTopic in data) ? (
              <QuickLink href={linkTo({ t: lastTopic, s: last.get("s") ?? undefined, q: Number(last.get("q")) || undefined })} icon={<History className="size-[18px]" />} label="આગળ વાંચો" sub={vachNo(lastTopic) ? vachLabel(vachNo(lastTopic))[0] : lastTopic.split(" · ")[0]} />
            ) : (
              <QuickLink href={browse} icon={<History className="size-[18px]" />} label="વાંચવાનું શરૂ કરો" sub={`${guDigits(Object.keys(data).length)} ${topicWord}${book === "bv" ? ` · ${guDigits(unique.length)} પાઠ` : ""}`} />
            )}
          </div>
          {sv && <div className="home-topics">
            <a href={browse}>{yogi?"વિભાગો":book==="bv"?"વર્ષ":"વિષયો"} ›</a>
            {(yogi?["જીવન ભાવના","પ્રાર્થના","હૃદયની વાતો"]:book==="bv"?Object.keys(data).slice(0,3):book==="sd"?["પરિવાર","સદાચાર","સંગ શુદ્ધિ"]:["સેવા","ઉપાસના","અંતર્દૃષ્ટિ"]).filter(t=>data[t]).map(t=><a key={t} href={yogi?"/yogi-gita?deck="+yogi.names.indexOf(t):linkTo({t})}>{t}</a>)}
          </div>}
        </div>
      )}

      {q && <h2 className="mt-4 text-lg font-semibold">શોધનાં પરિણામો</h2>}
      {q && topics.length>0 && <div className="mt-3 flex flex-wrap gap-2">{topics.map(t=><a className="rounded-full bg-saffron-soft text-sm py-2 px-3 text-saffron" key={t} href={yogi?"/yogi-gita?deck="+yogi.names.indexOf(t):linkTo({ t })} onClick={()=>!yogi&&setQuery("")}>{t}</a>)}</div>}
      {found && found.subs.length > 0 && <SubResults key={q} subs={found.subs} onOpen={() => setQuery("")} />}
      {found && found.results.length > 0 && <SearchResults q={q} results={found.results} />}
      {q && !topics.length && !found?.subs.length && !found?.results.length && <p className="py-16 text-center text-sm text-muted-foreground">કંઈ મળ્યું નહીં</p>}

      {!q && <Drawer showSwipeHandle open={more} onOpenChange={setMore}>
        <DrawerTrigger className="more-link flex items-center justify-center gap-2 mx-auto text-sm font-medium text-saffron min-h-11">વધુ જુઓ <ChevronRight size={16}/></DrawerTrigger>
        <DrawerContent className="mx-auto max-w-xl">
        <DrawerHeader><DrawerTitle>{L().name} · વધુ જુઓ</DrawerTitle></DrawerHeader>
        <div className="overflow-y-auto px-4 pb-8" onClickCapture={e=>{if((e.target as HTMLElement).closest('a[href]'))setMore(false)}}>
          <a className="block p-3 text-center rounded-xl border text-saffron" href="/?move=receive">જૂની એપની માહિતી લાવો</a>
      {topics.length > 0 && (
        <>
          <h3 className="mt-5 mb-3 text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {yogi ? (q?"વિભાગો":"આજે વાંચવા જેવા વિભાગો") : q ? `વિષયો · ${topics.length}` : book === "bv" ? "આજે વાંચવા જેવાં વર્ષ" : "આજે વાંચવા જેવા વિષયો"}
          </h3>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4 md:gap-3">
            {(q ? topics : picks).map((t, n) => (
              <GlassTile key={t}>
              <a href={yogi?"/yogi-gita?deck="+yogi.names.indexOf(t):linkTo({ t })} onClick={() => !yogi&&setQuery("")}
                style={{ animationDelay: `${Math.min(n * 12, 240)}ms` }}
                className="subject-tile press enter flex min-h-20 flex-col justify-between gap-2 rounded-2xl border bg-card p-3.5 transition-colors duration-150 hover:border-saffron/40">
                <span className="text-base leading-snug font-medium">{t}</span>
                <span className="text-xs text-muted-foreground tabular-nums">{guDigits(yogi||book==="sd"||book==="bv"?(data[t][0].count??0):data[t].length)} {book==="bv"?"પાઠ":yogi||book==="sd"?"કાર્ડ":L().sub}</span>
              </a>
              </GlassTile>
            ))}
          </div>
          {!q && (
            <GlassTile>
            <a href={browse}
              className="press group mt-3 flex items-center justify-center gap-1.5 rounded-2xl border border-dashed py-3.5 text-sm font-medium text-saffron transition-colors duration-150 hover:border-saffron/50">
              {yogi?"બધા ૬ વિભાગો જુઓ":book==="bv"?<>બધાં {guDigits(Object.keys(data).length)} વર્ષ જુઓ</>:<>બધા {guDigits(Object.keys(data).length)} વિષયો જુઓ</>}
              <ChevronRight className="size-4 transition-transform duration-200 ease-(--ease-out) group-hover:translate-x-0.5" />
            </a>
            </GlassTile>
          )}
        </>
      )}

      {!q && vachPicks.length > 0 && (
        <>
          <h3 className="mt-5 mb-3 text-xs font-medium tracking-wide text-muted-foreground uppercase">આજે વાંચવા જેવાં વચનામૃત</h3>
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
                  <span className="text-xs text-muted-foreground tabular-nums">{guDigits(vachCount(byVach, n))} અમૃત બિંદુ</span>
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

      {!q && (
        <><InstallHint /><ReminderCard key={yogi?"yg":readBook()} />
        <section className="mt-5 overflow-hidden rounded-3xl border bg-card md:grid md:grid-cols-[2fr_3fr]">
          <img src={yogi?"/yogi-cover.webp":img.mahant.src} alt={yogi?"યોગીજી મહારાજ":img.mahant.alt} title={yogi?"અનિર્દેશ":imageCredit()} loading="lazy" className={cn("h-60 w-full object-cover md:h-full", yogi?"object-[50%_52%]":book==="sv" ? "object-[50%_15%]" : "object-[62%_35%]")} />
          <div className="card-glow p-5 md:p-8">
            <p className="text-xs font-medium tracking-wide text-saffron">{L().name} વિશે{!yogi&&" · About"}</p>
            {yogi ? (<>
              <h2 className="mt-2 font-serif text-2xl font-semibold tracking-tight">બ્રહ્મસ્વરૂપ યોગીજી મહારાજની યોગી ગીતા</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">યોગીજી મહારાજનો હસ્તલિખિત પત્ર, સૂનૃતના સાત મુદ્દા, મહેળાવમાં કરેલી પ્રાર્થના, જીવન ભાવના અને હૃદયની વાતો અહીં વાંચી શકો છો. નિવેદનમાં પ્રમુખસ્વામી મહારાજ અને યોગીજી મહારાજના આશીર્વાદ પત્રો છે.</p>
              <a className="mt-2 block text-sm text-saffron" href="https://www.anirdesh.com/yogi-gita/">મૂળ ગ્રંથ · અનિર્દેશ ↗</a>
            </>) : book === "bv" ? (<>
              <h2 className="mt-2 font-serif text-2xl font-semibold tracking-tight">મહંત સ્વામી મહારાજના હસ્તાક્ષરમાં બ્રહ્મવિદ્યાનો પાઠ</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                ધનુર્માસમાં (૧૬ ડિસેમ્બરથી ૧૪ જાન્યુઆરી) મહંત સ્વામી મહારાજ રોજ એક પાઠ લખે છે. અહીં {guDigits(Object.keys(data).length)} વર્ષના {guDigits(unique.length)} પાઠ તેમના હસ્તાક્ષર અને છાપેલા અક્ષરમાં છે.
                મૂળ: baps.org · © BAPS સ્વામિનારાયણ સંસ્થા
              </p>
            </>) : book === "sd" ? (<>
              <h2 className="mt-2 font-serif text-2xl font-semibold tracking-tight">મહંત સ્વામી મહારાજ રચિત સત્સંગ દીક્ષા</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                આજ્ઞા અને ઉપાસનાના સિદ્ધાંતોનો ૩૧૫ શ્લોકનો ગ્રંથ. અહીં દરેક શ્લોક ગુજરાતી લિપિમાં અને તેનો ગુજરાતી અર્થ {guDigits(Object.keys(data).length)} વિષયોમાં ગોઠવેલા છે.
                લખાણ: anirdesh.com · © સ્વામિનારાયણ અક્ષરપીઠ
              </p>
            </>) : sv ? (<>
              <h2 className="mt-2 font-serif text-2xl font-semibold tracking-tight">અક્ષરબ્રહ્મ ગુણાતીતાનંદ સ્વામીની વાતો</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                ગુણાતીતાનંદ સ્વામીએ સત્સંગીઓને કરેલી વાતોનો સંગ્રહ એટલે સ્વામીની વાતો. અહીં તેનાં {guDigits(parts().length)} પ્રકરણની {guDigits(unique.length)} વાતો {guDigits(Object.keys(data).length)} વિષયોમાં ગોઠવેલી છે.
                લખાણ: anirdesh.com
              </p>
            </>) : (<>
              <h2 className="mt-2 font-serif text-2xl font-semibold tracking-tight">ભગવાન સ્વામિનારાયણની વાણી</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                સંવત ૧૮૭૬ થી ૧૮૮૬ (ઈ.સ. ૧૮૧૯–૧૮૨૯) દરમિયાન ગઢડા, સારંગપુર, કારિયાણી, લોયા, પંચાળા, વરતાલ, અમદાવાદ વગેરે સ્થળે
                ભગવાન સ્વામિનારાયણે આપેલા ૨૭૩ ઉપદેશો એટલે વચનામૃત. અહીં તેમાંથી {guDigits(unique.length)} અમૃત બિંદુ {guDigits(Object.keys(data).length)} વિષયોમાં ગોઠવેલાં છે.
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
        </section></>
      )}
        </div></DrawerContent>
      </Drawer>}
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
  const text = yg?"બ્રહ્મસ્વરૂપ યોગીજી મહારાજની યોગી ગીતા વાંચો 🙏":"વચનામૃત, સ્વામીની વાતો, યોગી ગીતા, સત્સંગ દીક્ષા અને બ્રહ્મવિદ્યાનો પાઠ — વિષય પ્રમાણે વાંચો, સાચવો અને મિત્રોને મોકલો 🙏"
  const go = async () => {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) return void navigator.share({ title: yg?"યોગી ગીતા":"અમૃત બિંદુ", text, url }).catch(() => {})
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
  const drag = useRef<{x:number;left:number;id:number;moved:boolean}|null>(null)
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined)
  const slides = [...items.slice(-CLONES), ...items, ...items.slice(0, CLONES)] // [4,5, 1..5, 1,2]
  const step = () => (track.current?.firstElementChild as HTMLElement | null)?.offsetWidth || 1
  const jump = (pos: number) => track.current && (track.current.scrollLeft = pos * step())

  useLayoutEffect(() => void jump(CLONES), []) // start on the real first card
  const textSize = useTextSize()
  useLayoutEffect(() => {
    const el = track.current
    if (!el) return
    const fit = () => {
      if (!el.clientHeight) return
      const links = Array.from(el.querySelectorAll("a"))
      const boxes = links.map(a => a.querySelector("blockquote")!)
      const style = getComputedStyle(links[0])
      const available = el.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
      if (innerWidth >= 768) {
        // Satsang Diksha: verse and meaning share one size on wide screens too.
        boxes.forEach(box => {
          const verse = box.previousElementSibling as HTMLElement | null
          if (verse?.classList.contains("ink-box")) return
          box.style.fontSize = verse ? "calc(22px * var(--ts))" : ""
          box.style.webkitLineClamp = verse ? "unset" : ""
          if (verse) verse.style.fontSize = box.style.fontSize
        })
        return
      }
      // Same rule for every book: the largest text (26 → 17px, times the reader's A+/A−) that shows all of it;
      // past the minimum, as many whole lines as fit. Satsang Diksha's verse sits above, at the same size.
      const ts = parseFloat(getComputedStyle(boxes[0]).getPropertyValue("--ts")) || 1 // textSize is a step number, --ts the multiplier
      boxes.forEach(box => {
        const verse = box.previousElementSibling as HTMLElement | null
        // Brahmavidya: typed words at the smallest size (18 → 17px); the handwriting takes the room that is left.
        if (verse?.classList.contains("ink-box")) {
          box.style.webkitLineClamp = "unset"
          for (let size = 18; size >= 17; size--) {
            box.style.fontSize = size * ts + "px"
            const left = available - box.getBoundingClientRect().height - (box.nextElementSibling?.clientHeight ?? 20) - 22
            verse.style.setProperty("--max", Math.max(64, left) + "px")
            if (left >= 96) break
          }
          return
        }
        let lines = 1
        for (let size = 26; ; size--) {
          box.style.fontSize = size * ts + "px"
          if (verse) verse.style.fontSize = box.style.fontSize
          const room = available - (verse?.getBoundingClientRect().height ?? 0) - (box.nextElementSibling?.clientHeight ?? 20) - 7
          box.style.webkitLineClamp = "unset"
          const line = parseFloat(getComputedStyle(box).lineHeight)
          lines = Math.max(1, Math.floor(room / line))
          if (size <= 17 || box.getBoundingClientRect().height <= lines * line + 1) break
        }
        box.style.webkitLineClamp = String(lines)
      })
    }
    const observer = new ResizeObserver(fit)
    observer.observe(el)
    document.fonts.addEventListener("loadingdone",fit)
    return () => {observer.disconnect();document.fonts.removeEventListener("loadingdone",fit)}
  }, [textSize,items[0]?.quote.text])
  const onScroll = () => {
    const el = track.current
    if (!el) return
    const pos = Math.round(el.scrollLeft / step())
    setAt((((pos - CLONES) % n) + n) % n)
    clearTimeout(settle.current)
    if(drag.current?.moved)return
    settle.current = setTimeout(() => { // once the swipe has stopped on a copy, swap to the real card
      const p = Math.round(el.scrollLeft / step())
      if (p < CLONES) jump(p + n)
      else if (p >= CLONES + n) jump(p - n)
    }, 120)
  }
  const go = (pos: number) => track.current?.scrollTo({ left: pos * step(), behavior: "smooth" })
  const posNow = () => Math.round((track.current?.scrollLeft ?? 0) / step())
  function finish(e:React.PointerEvent<HTMLDivElement>){
    const d=drag.current
    if(!d || d.id!==e.pointerId)return
    drag.current=null
    if(!d.moved)return
    const el=e.currentTarget
    const delta=el.scrollLeft-d.left
    el.style.scrollSnapType=""
    el.style.cursor=""
    go(Math.round(d.left/step())+(Math.abs(delta)>32?Math.sign(delta):0))
  }
  const sameDay=onThisDay(items)
  const saved=useSaved()
  const [report,setReport]=useState(false)
  const item=items[at]??items[0]
  const liked=saved.some(x=>quoteKey(x.quote)===quoteKey(item.quote))
  const url=item.quote.vachno<0?location.origin+"/yogi-gita?deck="+item.quote.vach.split("-")[0]+"&n="+(item.quote.no-1):linkTo({a:quoteCode(item.quote)})
  return <div data-same-day={sameDay||undefined} className="daycard mt-3 rounded-3xl border bg-card overflow-hidden">
    <div className="flex items-center gap-2 px-4 pt-4 font-semibold text-sm"><Sunrise size={20}/>{L().today}{sameDay && <span>· {writtenOn(item.quote.vachno)}</span>}<span className="ml-auto text-xs">{guDigits(at+1)} / {guDigits(n)}</span></div>
    <div ref={track} style={{cursor:"grab",userSelect:"none"}} onDragStart={e=>e.preventDefault()}
    onPointerDown={e=>{
      if(e.pointerType==="mouse" && e.button===0)drag.current={x:e.clientX,left:e.currentTarget.scrollLeft,id:e.pointerId,moved:false}
    }}
    onPointerMove={e=>{
      const d=drag.current,el=e.currentTarget
      if(!d||d.id!==e.pointerId||!(e.buttons&1))return
      const dx=d.x-e.clientX
      if(!d.moved){
        if(Math.abs(dx)<6)return
        clearTimeout(settle.current)
        d.moved=true
        el.setPointerCapture(e.pointerId)
        el.style.scrollSnapType="none"
        el.style.cursor="grabbing"
      }
      el.scrollLeft=d.left+Math.max(-step(),Math.min(step(),dx))
    }}
    onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish} onScroll={onScroll} aria-roledescription="carousel" className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none]">
    {slides.map((it,i)=>{
      const k=((i-CLONES)%n+n)%n
      return <a draggable={false} style={{cursor:"inherit"}} key={i} tabIndex={k===at&&i===k+CLONES?0:-1} className="w-full shrink-0 snap-center px-4 py-3" href={it.quote.vachno<0?"/yogi-gita?deck=today&n="+k:linkTo({t:TODAY,q:k+1})}>
      {it.quote.shlok && <Shlok text={it.quote.shlok.split("\n").slice(0, 2).join("\n")} />}
      {it.quote.ink && <Ink vachno={it.quote.vachno} size={it.quote.ink} text={it.quote.text} />}
      <blockquote className={cn("font-serif text-foreground line-clamp-4 font-medium leading-[1.65] text-[length:var(--qs)]", it.quote.ink && "whitespace-pre-line")}>{it.quote.text}</blockquote>
      <p className="mt-1 text-sm font-medium">{refName(it.quote).replace(/^(વચનામૃત|સ્વામીની વાતો|સત્સંગ દીક્ષા|યોગી ગીતા · |બ્રહ્મવિદ્યાનો (?=પાઠ))/,"")}</p></a>})}
    </div>
    <div className="mx-3 flex items-center border-t py-1 text-foreground">
    <button className="grid place-items-center size-11" aria-label="સાચવો" aria-pressed={liked} onClick={()=>toggleSaved(item)}><Bookmark size={20} fill={liked?"currentColor":"none"}/></button>
    <ShareMenu key={quoteKey(item.quote)} item={item} url={url} onReport={()=>setReport(true)}/>
    <div className="flex flex-1 justify-center">{items.map((_,k)=><button key={k} aria-label={guDigits(k+1)} className="p-1 py-4" onClick={()=>go(k+CLONES)}><span className={cn("block rounded-full size-1.5",k===at?"bg-saffron":"bg-muted-foreground/35")}/></button>)}</div>
    {[-1,1].map(d=><button key={d} className="grid place-items-center size-11" aria-label={d<0?"પાછલું":"આગલું"} onClick={()=>go(posNow()+d)}>{d<0?<ChevronLeft/>:<ChevronRight/>}</button>)}
    </div><FeedbackSheet open={report} onOpenChange={setReport} item={item}/>
  </div>
}

function QuickLink({ href, onClick, icon, label, sub }: { href?: string; onClick?: () => void; icon: React.ReactNode; label: string; sub: string }) {
  const cls = "press flex min-w-0 flex-row items-center gap-3 overflow-hidden rounded-2xl border bg-card p-3 text-left transition-colors duration-150 hover:border-foreground/20 md:flex-row md:items-center md:gap-3 md:p-4"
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
      <h3 className="mb-3 text-xs font-medium tracking-wide text-muted-foreground uppercase tabular-nums">{L().sub} · {guDigits(subs.length)}</h3>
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
        <Button variant="outline" className="press mt-3 w-full" onClick={() => setAll(true)}>બધા {guDigits(subs.length)} {L().sub} જુઓ</Button>
      )}
    </div>
  )
}

function SearchResults({ q, results }: { q: string; results: (Item & { where: string[] })[] }) {
  const [limit, setLimit] = useState(12)
  useEffect(() => setLimit(50), [q])
  const shown = results.slice(0, limit)
  return (
    <div className="mt-10 max-w-2xl">
      <h3 className="mb-4 text-xs font-medium tracking-wide text-muted-foreground uppercase tabular-nums">
        “{q}” · {guDigits(results.length)} {L().unit}
      </h3>
      <div className="space-y-3 md:space-y-4">
        {shown.map((r) => (
          <QuoteCard key={quoteKey(r.quote)} item={r} url={r.quote.vachno<0?location.origin+"/yogi-gita?deck="+r.quote.vach.split("-")[0]+"&n="+(r.quote.no-1):linkTo({ a: quoteCode(r.quote) })} where={r.where} q={q} />
        ))}
      </div>
      {results.length > limit && (
        <Button variant="outline" className="press mt-8 w-full" onClick={() => setLimit(limit + 12)}>
          વધુ બતાવો · {guDigits(results.length - limit)} બાકી
        </Button>
      )}
    </div>
  )
}

// ── Mobile flashcard deck ────────────────────────────────────────────────────
