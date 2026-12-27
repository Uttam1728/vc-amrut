import { Viewer } from "./letter"
import { TopicView } from "./features/topic-view"
import { TabBar, HeaderButtons } from "./features/nav"
import { TOPICS, TODAY, SAVED, guDigits, refName } from "./lib/data"
import { names, sections, dailyItems, ygItems, ygLink } from "./library"
import { quoteKey, useSaved } from "./lib/store"
import {
  ChevronLeft,
  ChevronRight,
  History,
  Sunrise,
  Heart,
  HandHeart,
  BookOpen,
  ScrollText,
  Feather,
} from "lucide-react"

export function YogiReader() {
  const params = new URLSearchParams(location.search)
  const g = sections[Number(params.get("deck"))] ? Number(params.get("deck")) : 0
  const isToday = params.get("deck") === "today"
  const title = isToday ? TODAY : names[g]
  const items = isToday ? dailyItems() : sections[g]
  document.title = title + " · યોગી ગીતા"
  return (
    <div className="flex h-dvh flex-col bg-background md:flex-row">
      <main className="min-h-0 flex-1 overflow-y-auto pr-[env(safe-area-inset-right,0px)] pb-[calc(3.6rem+var(--tab-bottom))] md:pb-0">
        <TopicView
          title={title}
          sections={[{ name: title, items }]}
          route={{ t: title, q: Number(params.get("n")) + 1 }}
          pickerItems={names}
          pickerCount={(n) => sections[names.indexOf(n)].length}
        />
      </main>
      <TabBar current={title} />
      <Viewer />
    </div>
  )
}

export function YogiIndex({ saved }: { saved: boolean }) {
  const favorites = useSaved().filter((it) => it.quote.vachno < 0)
  const last = ygItems.find((it) => it.quote.vach === localStorage.ygLast)
  const back = (
    <a href="/yogi-gita" aria-label="પાછા જાઓ">
      <ChevronLeft />{saved && "યોગી ગીતા"}
    </a>
  )
  return (
    <div id="cards">
      {saved && <div className="absolute top-3 right-3 z-20 rounded-full bg-background/60">
        <HeaderButtons onImage />
      </div>}
      {saved ? (
        <>
          <div className="flex py-5">{back}</div>
          <h2 className="head">સાચવેલાં · {guDigits(favorites.length)}</h2>
          {favorites.length === 0 ? (
            <p className="empty-reading rounded-3xl border p-6">હજી કોઈ કાર્ડ સાચવ્યું નથી. કાર્ડ પર બે વાર ટૅપ કરીને તેને અહીં સાચવો.</p>
          ) : (
            favorites.map((it) => (
              <a key={quoteKey(it.quote)} className="list" href={ygLink(it)}>
                <small>{refName(it.quote)}</small>
                {it.quote.text.slice(0, 78)}
              </a>
            ))
          )}
        </>
      ) : (
        <>
          <header className="glow-header section-nav">
            {back}<h1>વિભાગો</h1><HeaderButtons themeOnly />
          </header>
          <div className="sections-banner">
            <strong>યોગી ગીતા</strong>
            <p>{guDigits(names.length)} વિભાગ · {guDigits(ygItems.length)} કાર્ડ</p>
          </div>
          {last && (
            <a className="resume" href={ygLink(last)}>
              <History />
              <span>
                આગળ વાંચો<strong>{refName(last.quote)}</strong>
              </span>
              <ChevronRight />
            </a>
          )}
          <div className="section-grid">
            {[4, 5, 3, 2, 0, 1].map((g) => {
              const Icon = [Sunrise, Heart, HandHeart, BookOpen, ScrollText, Feather][g]
              const n = sections[g].length,
                count = sections[g].filter(
                  (it) => Number(localStorage.getItem("read:" + quoteKey(it.quote))) > 0,
                ).length
              return (
                <a key={g} className="tile" href={ygLink(sections[g][0])}>
                  <div className="row">
                    <span className="medal">
                      <Icon />
                    </span>
                    <ChevronRight />
                  </div>
                  <strong>{names[g]}</strong>
                  <small>
                    {guDigits(count)} / {guDigits(n)} {g === 5 ? "પાનાં" : "કાર્ડ"} વાંચ્યાં
                  </small>
                  <div className="meter">
                    <i style={{ width: (100 * count) / n + "%" }} />
                  </div>
                </a>
              )
            })}
          </div>
        </>
      )}
      <TabBar current={saved ? SAVED : TOPICS} />
    </div>
  )
}
