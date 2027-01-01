import { useMonthlyReadings } from "./features/niyam"
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { CalendarDays, Heart, House, ListChecks, Search, Bookmark, ScrollText, PanelLeftClose } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"
import { search } from "@/lib/search"
import { isLatin, matches } from "@/lib/translit"
import {subscribe,snapshot,selectBook,initialBook,dailyItems,names,ygLink} from "./library"
import {Viewer} from "./letter"
import {YogiIndex} from "./yogi-gita"
import {useSyncExternalStore} from "react"
import { type Item, type Route, type BookId, useFavVachs, linkTo, formatRoute, nav, quoteKey, useLists, useRoute, useSaved, readBook, bookOf } from "@/lib/store"
import { type Section, HOME, TOPICS, TODAY, TODAY_COUNT, todays, FAV, SAVED, VACHS, parts, isPrakaran, vachNo, vachLabel, shortCode, type ByVach, vachItems, total, images, L } from "@/lib/data"
import { takeScroll } from "@/lib/updateReady"
import { TabBar, SideRail, SideLink, HeaderButtons, BookSwitch } from "@/features/nav"
import { TopicView } from "@/features/topic-view"
import { FeedbackSheet } from "@/features/quote-card"
import { Home, SearchInput, ShareAppButton } from "@/features/home"
import { TopicsPage, VachPage } from "@/features/browse"

export default function App() {
  useMonthlyReadings()
  const model=useSyncExternalStore(subscribe,snapshot)
  const data=model?.data
  const yg=model?.book==="yg"
  const view=model?.book??initialBook()
  const [queries,setQueries]=useState<Record<string,string>>({})
  const query=queries[view]??history.state?.readerSource?.query??""
  const setQuery=(q:string)=>setQueries(prev=>({...prev,[view]:q}))

  const sourceQuery=useRef(query);sourceQuery.current=query
  useEffect(()=>{
    const restore=()=>{
      const state=history.state?.readerSource
      if(!state)return
      setQueries(prev=>({...prev,[location.pathname==="/yogi-gita"?"yg":readBook()]:state.query??""}))
      requestAnimationFrame(()=>requestAnimationFrame(()=>document.querySelector("main")?.scrollTo(0,state.y)))
    }
    const entered=(e:HashChangeEvent)=>{
      if(pending===e.oldURL){
        history.replaceState({cardOrigin:true},"")
        pending=""
      }
    }
    let pending=""
    const remember=(e:MouseEvent)=>{
      const target=e.target as Element
      if(e.metaKey||e.ctrlKey||target.closest('[aria-label="પાછા જાઓ"]'))return
      const main=document.querySelector("main")
      if(!main||!target.closest("a,button"))return
      if(target.closest('[aria-label="ગ્રંથ · Book"]'))return
      if(main.querySelector("figure[aria-hidden]")&&!target.closest("nav"))return
      history.replaceState({...history.state,readerSource:{query:sourceQuery.current,filter:main.querySelector<HTMLInputElement>(".glow-header input")?.value,y:main.scrollTop}},"")
      pending=location.href
      setTimeout(()=>{pending=""},500)
    }
    addEventListener("click",remember,true)
    addEventListener("popstate",restore)
    addEventListener("hashchange",entered)
    return ()=>{removeEventListener("click",remember,true);removeEventListener("popstate",restore);removeEventListener("hashchange",entered)}
  },[])
  const urlRoute = useRoute()
  const shortRoutes=model?.links.routes??new Map<string,Route>()
  const route = useMemo(() => {
    const target = urlRoute.a ? shortRoutes.get(urlRoute.a) : undefined
    return target ? { ...target, s: urlRoute.s ?? target.s, q: urlRoute.q ?? target.q } : urlRoute
  }, [urlRoute, shortRoutes])
  const saved = useSaved()
  const lists = useLists()
  const favVachs = useFavVachs()
  const [sideFeedback, setSideFeedback] = useState(false)
  const book = readBook()
  useEffect(() => void (document.title = yg?"યોગી ગીતા":book === "sv" ? "સ્વામીની વાતો · Swamini Vato" : book === "bv" ? "બ્રહ્મવિદ્યાનો પાઠ · Brahmavidya" : book === "sd" ? "સત્સંગ દીક્ષા · Satsang Diksha" : matchMedia("(display-mode: browser)").matches ? "અમૃત બિંદુ · Amrut Bindu | Vachanamrut, Swamini Vato & more" /* as in index.html, for Google */ : "અમૃત બિંદુ · Amrut Bindu"), [book,yg])
  // Saved shows the book you're in; "બધાં" shows them all (saved quotes keep their full text, so the other books needn't load)
  const [savedBook, setSavedBook] = useState<BookId | "all">(book)
  // Sidebar can fold to an icon rail. First visit: folded on short screens (a phone turned sideways), open otherwise; then your choice is kept.
  const [folded, setFolded] = useState(() => { const v = localStorage.getItem("sideFolded"); return v ? v === "1" : innerHeight < 560 })
  const toggleSide = () => setFolded((f) => (localStorage.setItem("sideFolded", f ? "0" : "1"), !f))

  useEffect(()=>{
    if(!model||yg)return
    const {a,b}=urlRoute
    if(a&&book==="vach"&&!shortRoutes.has(a)){
      const p=new URLSearchParams(location.hash.slice(1));p.set("b","sv")
      history.replaceState(null,"","#"+p)
      dispatchEvent(new HashChangeEvent("hashchange"))
      return
    }
    if((urlRoute.t||a)&&book!==(b??"vach"))void selectBook(b??"vach",false)
  },[urlRoute,model,book,shortRoutes,yg])
  const unique=model?.unique??[]
  const byVach:ByVach=model?.byVach??new Map()
  useLayoutEffect(()=>{setSavedBook(book)},[book])

  const topics = data ? Object.keys(data) : []
  const current = yg ? HOME : route.t && (route.t === TODAY || route.t === SAVED || route.t === TOPICS || route.t === VACHS || byVach.has(vachNo(route.t)) || (data && route.t in data)) ? route.t : HOME
  useLayoutEffect(() => void document.querySelector("main")?.scrollTo(0, 0), [current])
  // an update reloaded the app: back to the same place, once the quotes are there
  useEffect(() => {
    if (!data) return
    const y = takeScroll()
    if (y) requestAnimationFrame(() => document.querySelector("main")?.scrollTo(0, y))
  }, [data])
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
    localStorage.setItem("last:"+book,here)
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
      const keep = (it: Item) => it.quote.vachno>=0 && (savedBook === "all" || bookOf(it.quote.vachno) === savedBook)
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
  const searching = q.length >= (isLatin(q) ? 3 : 2) // shorter English only filters topic names

  const found = useMemo(() => yg && q ? {topics:topics.filter(t=>t.includes(q)),subs:[],results:unique.filter(it=>it.quote.text.includes(q)).map(it=>({...it,where:[it.topic]}))} : (data && searching ? search(data, q, quoteKey) : null), [data, q, searching])
  // by name only: a topic isn't a match because one of its quotes has the word (the quote itself is in the results)
  const visibleTopics = found ? found.topics : q ? topics.filter((t) => matches(t, q)) : topics
  const todayCount = data && !yg ? todays(data).length : TODAY_COUNT
  const pickerItems = [TODAY, SAVED, ...topics]
  const savedCount = yg?saved.filter(it=>it.quote.vachno<0).length:saved.length + lists.reduce((n, l) => n + l.items.length, 0)
  const pickerCount = (t: string) => (t === TODAY ? todayCount : t === SAVED ? savedCount : data ? total(data[t]) : 0)

  if(yg && (urlRoute.t==="topics"||urlRoute.t==="saved"))return <YogiIndex saved={urlRoute.t==="saved"}/>
  return (
    <div className="flex h-dvh flex-col bg-background md:flex-row">
      {/* Sidebar (desktop) */}
      {/* Landscape iPhone: the notch sits at a side edge; the sidebar grows by that inset and keeps its content clear of it */}
      <aside className={cn("card-glow hidden shrink-0 flex-col border-r pl-[env(safe-area-inset-left,0px)] transition-[width] duration-200 ease-out md:flex",
        folded && !yg ? "w-[calc(4rem+env(safe-area-inset-left,0px))]" : "w-[calc(20rem+env(safe-area-inset-left,0px))]")}>
        {yg ? <div className="space-y-4 p-5">
          <div className="flex items-center justify-between"><strong>યોગી ગીતા</strong><HeaderButtons /></div>
          <BookSwitch />
          <SearchInput value={query} onChange={setQuery} placeholder="વિભાગ કે શબ્દ શોધો…" className="h-9 px-3" />
          <nav className="grid gap-4">
            <a href="#topics">વિભાગો</a>
            <a href="/yogi-gita?deck=today">આજની પ્રેરણા</a>
            <a href="#saved">સાચવેલાં</a>
          </nav>
        </div> : folded ? (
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
            <SearchInput value={query} onChange={setQuery} placeholder={`${book === "bv" ? "વર્ષ" : "વિષય"} કે ${L().one} શોધો…`} className="h-9 pl-8" />
          </div>
        </div>
        <ScrollArea className="min-h-0 flex-1">
          <nav className="space-y-px px-3 pb-4">
            {!q && (
              <>
                <SideLink t={HOME} current={current} icon={<House className="size-4" />} label="હોમ" />
                <SideLink t={VACHS} current={vachNo(current) ? VACHS : current} icon={<ScrollText className="size-4" />} label={L().tab} />
                <SideLink t={TODAY} current={current} icon={<CalendarDays className="size-4" />} label={L().today} count={todayCount} />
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
            {q && !visibleTopics.length && !found?.subs.length && !found?.results.length && <p className="px-2.5 py-6 text-sm text-muted-foreground">કંઈ મળ્યું નહીં</p>}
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
      <main className="min-h-0 flex-1 overflow-y-auto pr-[env(safe-area-inset-right,0px)] pb-[calc(3.6rem+var(--tab-bottom))] md:pb-0">
        {!data ? (
          <LoadingSkeleton />
        ) : current === TOPICS && !searching && book !== "bv" ? (
          <TopicsPage data={data} />
        ) : (current === VACHS || current === TOPICS) && !searching ? (
          <VachPage byVach={byVach} />
        ) : searching || current === HOME ? (
          <Home yogi={yg?{daily:dailyItems(),link:ygLink,names}:undefined} data={data} byVach={byVach} unique={unique} query={query} setQuery={setQuery} topics={visibleTopics} found={found} savedCount={savedCount} />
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
      <TabBar current={current} />{yg&&<Viewer/>}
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
