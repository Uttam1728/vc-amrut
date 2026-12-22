import { useMonthlyReadings } from "./features/niyam"
import { useEffect, useLayoutEffect, useMemo, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { CalendarDays, Heart, House, ListChecks, Search, Bookmark, ScrollText, PanelLeftClose, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"
import { Glassy } from "@/components/glass"
import { matches } from "@/lib/translit"
import { createQuoteLinks } from "@/lib/quoteLinks"
import { type Item, type Route, type BookId, useFavVachs, linkTo, formatRoute, setRouteEncoder, nav, quoteKey, useLists, useRoute, useSaved, readBook, setBook } from "@/lib/store"
import { type Data, type Section, HOME, TOPICS, TODAY, TODAY_COUNT, todays, FAV, SAVED, VACHS, parts, isPrakaran, vachNo, vachLabel, shortCode, type ByVach, vachItems, titles, total, sortAZ, images, L, isSV, vatoToData } from "@/lib/data"
import { useUpdateReady } from "@/lib/updateReady"
import { TabBar, SideRail, SideLink, HeaderButtons, BookSwitch } from "@/features/nav"
import { TopicView } from "@/features/topic-view"
import { FeedbackSheet } from "@/features/quote-card"
import { Home, SearchInput, ShareAppButton } from "@/features/home"
import { TopicsPage, VachPage } from "@/features/browse"

export default function App() {
  useMonthlyReadings()
  const [data, setData] = useState<Data | null>(null)
  const [query, setQuery] = useState("")
  const urlRoute = useRoute()
  const [shortRoutes, setShortRoutes] = useState(new Map<string, Route>())
  const route = useMemo(() => {
    const target = urlRoute.a ? shortRoutes.get(urlRoute.a) : undefined
    return target ? { ...target, s: urlRoute.s ?? target.s, q: urlRoute.q ?? target.q } : urlRoute
  }, [urlRoute, shortRoutes])
  const saved = useSaved()
  const lists = useLists()
  const favVachs = useFavVachs()
  const [sideFeedback, setSideFeedback] = useState(false)
  const book = readBook()
  useEffect(() => void (document.title = book === "sv" ? "સ્વામીની વાતો · Swamini Vato" : "વચનામૃત અમૃત બિંદુ · Vachanamrut Amrut Bindu"), [book])
  // Saved shows the book you're in; "બધાં" shows both (saved quotes keep their full text, so the other book needn't load)
  const [savedBook, setSavedBook] = useState<BookId | "all">(book)
  const updateReady = useUpdateReady()
  // Sidebar can fold to an icon rail. First visit: folded on short screens (a phone turned sideways), open otherwise; then your choice is kept.
  const [folded, setFolded] = useState(() => { const v = localStorage.getItem("sideFolded"); return v ? v === "1" : innerHeight < 560 })
  const toggleSide = () => setFolded((f) => (localStorage.setItem("sideFolded", f ? "0" : "1"), !f))

  useEffect(() => {
    const load = book === "sv"
      ? fetch("/vato.json").then((r) => r.json()).then(vatoToData)
      : Promise.all([fetch("/subtopics.json").then((r) => r.json()), fetch("/vach.json").then((r) => r.json())])
          .then(([d, t]: [Data, Record<string, string>]) => (Object.assign(titles, t), d))
    load.then((d: Data) => {
      // Quotes cut out of dialogue keep the speech's closing quote mark with no opening one (86 on the source) — drop it.
      for (const subs of Object.values(d))
        for (const s of subs)
          for (const q of s.quotes ?? []) if ((q.text.match(/["“”]/g) ?? []).length % 2) q.text = q.text.replace(/\s*["”]\s*$/, "")
      const sorted = sortAZ(d)
      const links = createQuoteLinks(sorted, { home: HOME, topics: TOPICS, today: TODAY, saved: SAVED, vachanamrut: VACHS })
      setRouteEncoder(links.shorten)
      setShortRoutes(links.routes)
      // A Swamini Vato link that lost its "b=sv" (shared from Saved's "બધાં" before Dec 2026): not a Vachanamrut code, so try that book.
      const p = new URLSearchParams(location.hash.slice(1))
      const a = p.get("a")
      if (book === "vach" && a && !links.routes.has(a)) {
        p.set("b", "sv")
        history.replaceState(null, "", "#" + p.toString())
        dispatchEvent(new HashChangeEvent("hashchange"))
      }
      setData(sorted)
    })
  }, [book])

  // A link into the other book switches to it (main.tsx then starts the app afresh with that book).
  useEffect(() => { if ((urlRoute.b ?? "vach") !== book && (urlRoute.b || urlRoute.a || (urlRoute.t && urlRoute.t !== "random"))) setBook(urlRoute.b ?? "vach") }, [urlRoute, book])

  // Every quote once (some are filed under two subtopics on the source site).
  const unique = useMemo(() => {
    if (!data) return []
    const seen = new Map<string, Item>()
    for (const [topic, subs] of Object.entries(data))
      for (const s of subs) for (const quote of s.quotes ?? []) if (!seen.has(quoteKey(quote))) seen.set(quoteKey(quote), { topic, sub: s.name, quote })
    return [...seen.values()]
  }, [data])

  const byVach: ByVach = useMemo(() => {
    const m: ByVach = new Map()
    for (const [topic, subs] of Object.entries(data ?? {}))
      for (const s of subs)
        for (const quote of s.quotes ?? []) {
          const ts = m.get(quote.vachno) ?? m.set(quote.vachno, new Map()).get(quote.vachno)!
          const items = ts.get(topic) ?? ts.set(topic, []).get(topic)!
          if (!items.some((i) => quoteKey(i.quote) === quoteKey(quote))) items.push({ topic, sub: s.name, quote })
        }
    return m
  }, [data])

  const topics = data ? Object.keys(data) : []
  const current = route.t && (route.t === TODAY || route.t === SAVED || route.t === TOPICS || route.t === VACHS || byVach.has(vachNo(route.t)) || (data && route.t in data)) ? route.t : HOME
  useLayoutEffect(() => void document.querySelector("main")?.scrollTo(0, 0), [current])
  // "#random" (the app-icon shortcut) opens one random amrut bindu
  useEffect(() => {
    if (!data || !unique.length || location.hash !== "#random") return
    const it = unique[Math.floor(Math.random() * unique.length)]
    const quotes = data[it.topic].find((x) => x.name === it.sub)!.quotes!
    nav({ t: it.topic, s: it.sub, q: quotes.findIndex((x) => quoteKey(x) === quoteKey(it.quote)) + 1 }, true)
    dispatchEvent(new HashChangeEvent("hashchange"))
  }, [data, unique])
  useEffect(() => {
    if (current === HOME || current === TOPICS || current === VACHS) return
    const here = formatRoute({ ...route, t: current })
    localStorage.setItem("last", here)
    if (current !== TODAY && current !== SAVED && !vachNo(current)) localStorage.setItem("lastTopic", here) // where the Topics tab returns to
  }, [route, current])

  const sections: Section[] = useMemo(() => {
    if (!data) return []
    if (current === TODAY) {
      const groups = new Map<string, Item[]>()
      for (const it of todays(data)) groups.set(`${it.topic} › ${it.sub}`, [...(groups.get(`${it.topic} › ${it.sub}`) ?? []), it])
      return [...groups].map(([name, items]) => ({ name, items }))
    }
    // Saved: favorites first, then the student's own lists — each one shows up as a "subtopic".
    if (current === SAVED) {
      const keep = (it: Item) => savedBook === "all" || (isSV(it.quote.vachno) ? "sv" : "vach") === savedBook
      return [
        { name: FAV, items: saved.filter(keep) }, ...lists.map((l) => ({ ...l, items: l.items.filter(keep) })),
        ...favVachs.filter((n) => byVach.has(n)).map((n) => ({ name: `${shortCode(vachLabel(n)[0])} · ${vachLabel(n)[2]}`, items: vachItems(byVach.get(n)!), vach: true })),
      ].filter((s) => s.items.length)
    }
    if (current === HOME || current === TOPICS || current === VACHS) return []
    if (isPrakaran(current)) {
      const n = vachNo(current)
      const [name, first, last] = parts().find(([, a, b]) => a <= n && n <= b)!
      const items: Item[] = []
      for (let id = first; id <= last; id++) {
        const topics = byVach.get(id)
        if (topics) items.push(...vachItems(topics).sort((a, b) => a.quote.no - b.quote.no))
      }
      return [{ name, items }]
    }
    // one Vachanamrut: its amrut bindu grouped by topic, the topic with the most first
    if (vachNo(current)) return [...byVach.get(vachNo(current))!].sort((a, b) => b[1].length - a[1].length).map(([name, items]) => ({ name, items }))
    return data[current].map((s) => ({ name: s.name, items: s.quotes?.map((quote) => ({ topic: current, sub: s.name, quote })) }))
  }, [data, current, unique, saved, lists, byVach, favVachs, savedBook])

  const q = query.trim()
  const searching = q.length >= 2 && !/[a-z]/i.test(q) // English input filters topic names only

  const results = useMemo(() => {
    if (!data || !searching) return []
    const hits = new Map<string, Item & { where: string[] }>()
    for (const [topic, subs] of Object.entries(data))
      for (const s of subs)
        for (const quote of s.quotes ?? [])
          if (quote.text.includes(q)) {
            const k = quoteKey(quote)
            const where = `${topic} › ${s.name}`
            const hit = hits.get(k)
            if (hit) hit.where.push(where)
            else hits.set(k, { topic, sub: s.name, quote, where: [where] })
          }
    return [...hits.values()]
  }, [data, q, searching])

  const visibleTopics = q ? topics.filter((t) => matches(t, q) || results.some((r) => r.topic === t)) : topics
  const pickerItems = [TODAY, SAVED, ...topics]
  const savedCount = saved.length + lists.reduce((n, l) => n + l.items.length, 0)
  const pickerCount = (t: string) => (t === TODAY ? TODAY_COUNT : t === SAVED ? savedCount : data ? total(data[t]) : 0)

  return (
    <div className="flex h-dvh flex-col bg-background md:flex-row">
      {/* Sidebar (desktop) */}
      {/* Landscape iPhone: the notch sits at a side edge; the sidebar grows by that inset and keeps its content clear of it */}
      <aside className={cn("card-glow hidden shrink-0 flex-col border-r pl-[env(safe-area-inset-left,0px)] transition-[width] duration-200 ease-out md:flex",
        folded ? "w-[calc(4rem+env(safe-area-inset-left,0px))]" : "w-[calc(20rem+env(safe-area-inset-left,0px))]")}>
        {folded ? (
          <SideRail current={current} onOpen={toggleSide} onSearch={() => { toggleSide(); setTimeout(() => document.querySelector<HTMLInputElement>("aside input")?.focus(), 220) }} />
        ) : (<>
        <div className="space-y-4 p-5 pb-3 short:space-y-2 short:p-3 short:pb-2">
          <div className="flex items-start justify-between">
            {/* app name = home link (like most apps' logo) */}
            <a href="#" onClick={() => setQuery("")} className="press min-w-0 rounded-md" aria-label="હોમ · Home">
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase short:hidden">{L().en}</p>
              <p className="mt-1 truncate text-lg font-semibold tracking-tight short:mt-0">{L().app}</p>
            </a>
            <div className="-mr-2 flex shrink-0 items-center">
              <HeaderButtons />
              <Button variant="ghost" size="icon" onClick={toggleSide} className="press size-9 text-muted-foreground" aria-label="મેનુ નાનું કરો · Collapse sidebar" data-tip="મેનુ નાનું કરો">
                <PanelLeftClose className="size-[18px]" />
              </Button>
            </div>
          </div>
          <BookSwitch />
          <div className="relative isolate">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <SearchInput value={query} onChange={setQuery} placeholder={`વિષય કે ${L().one} શોધો…`} className="h-9 pl-8" />
          </div>
        </div>
        <ScrollArea className="min-h-0 flex-1">
          <nav className="space-y-px px-3 pb-4">
            {!q && (
              <>
                <SideLink t={HOME} current={current} icon={<House className="size-4" />} label="હોમ" />
                <SideLink t={VACHS} current={vachNo(current) ? VACHS : current} icon={<ScrollText className="size-4" />} label={L().tab} />
                <SideLink t={TODAY} current={current} icon={<CalendarDays className="size-4" />} label={L().today} count={TODAY_COUNT} />
                <SideLink t={SAVED} current={current} icon={<Bookmark className="size-4" />} label="સાચવેલાં" count={savedCount} />
                {/* your lists, right under Saved (Favorites first) */}
                {[...(saved.length ? [{ name: FAV, n: saved.length }] : []), ...lists.map((l) => ({ name: l.name, n: l.items.length }))].map((l) => {
                  const on = current === SAVED && route.s === l.name
                  return (
                    <a key={l.name} href={linkTo({ t: SAVED, s: l.name })}
                      className={cn("press ml-5 flex items-center gap-2 rounded-md border-l px-2.5 py-1.5 text-sm",
                        on ? "border-saffron font-medium text-foreground" : "text-muted-foreground hover:text-foreground")}>
                      {l.name === FAV ? <Heart className="size-3.5" /> : <ListChecks className="size-3.5" />}
                      <span className="flex-1 truncate">{l.name === FAV ? "પસંદગી · Favorites" : l.name}</span>
                      <span className="text-xs tabular-nums opacity-60">{l.n}</span>
                    </a>
                  )
                })}
                <div className="mx-2.5 my-2 border-t" />
              </>
            )}
            {visibleTopics.map((t) => (
              <SideLink key={t} t={t} current={searching ? "" : current} label={t} count={data ? total(data[t]) : 0} onClick={() => setQuery("")} />
            ))}
            {q && visibleTopics.length === 0 && <p className="px-2.5 py-6 text-sm text-muted-foreground">કંઈ મળ્યું નહીં</p>}
          </nav>
        </ScrollArea>
        <div className="border-t px-5 py-3 text-xs text-muted-foreground">
          <div className="flex items-center justify-between">
            <ShareAppButton compact />
            <button className="press hover:text-foreground" onClick={() => setSideFeedback(true)}>સૂચન / ભૂલ જણાવો</button>
          </div>
          <FeedbackSheet open={sideFeedback} onOpenChange={setSideFeedback} />
        </div>
        </>)}
      </aside>

      {/* Main */}
      <main className="min-h-0 flex-1 overflow-y-auto pr-[env(safe-area-inset-right,0px)] pb-[calc(4.1rem+env(safe-area-inset-bottom,0px))] md:pb-0">
        {!data ? (
          <LoadingSkeleton />
        ) : current === TOPICS && !searching ? (
          <TopicsPage data={data} />
        ) : current === VACHS && !searching ? (
          <VachPage byVach={byVach} />
        ) : searching || current === HOME ? (
          <Home data={data} byVach={byVach} unique={unique} query={query} setQuery={setQuery} searching={searching} results={results} savedCount={savedCount} />
        ) : (
          <TopicView
            key={current}
            title={current}
            sections={sections}
            route={{ ...route, t: current }}
            pickerItems={pickerItems}
            pickerCount={pickerCount}
            savedFilter={current === SAVED ? [savedBook, setSavedBook] : undefined}
          />
        )}
      </main>
      <TabBar current={current} />
      <AnimatePresence>
        {updateReady && (
          <Glassy pull={false}>
          <motion.button
            onClick={() => location.reload()}
            initial={{ opacity: 0, y: -12, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
            className="glass press fixed top-[calc(env(safe-area-inset-top,0px)+0.6rem)] left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-foreground/10 px-4 py-2.5 text-sm font-medium shadow-lg"
            aria-label="નવું અપડેટ · Update the app"
          >
            <RefreshCw className="size-4 text-saffron" />
            <span className="whitespace-nowrap">નવું અપડેટ આવ્યું · <span className="text-saffron">ટૅપ કરો</span></span>
          </motion.button>
          </Glassy>
        )}
      </AnimatePresence>
    </div>
  )
}

/** Grey shapes in the layout's place while the quotes download (they pulse gently; still for reduced motion). */
function LoadingSkeleton() {
  return (
    <div aria-busy="true" className="relative grid h-full min-h-[60dvh] place-items-center overflow-hidden">
      <img src={images().manuscript.src} alt="" className="absolute inset-0 size-full scale-105 object-cover opacity-35 blur-[2px]" />
      <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-background/70 to-background" />
      <div className="relative text-center">
        <p className="font-serif text-4xl font-semibold tracking-tight md:text-5xl">{L().name}</p>
        <p className="mt-3 text-sm text-muted-foreground motion-safe:animate-pulse">ખૂલે છે…</p>
      </div>
    </div>
  )
}
