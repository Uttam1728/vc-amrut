import { useEffect, useRef, useState } from "react"
import { motion } from "motion/react"
import { Heart, Search } from "lucide-react"
import { cn } from "@/lib/utils"
import { GlassLens } from "@/components/liquid-glass/glass-lens"
import { GlassTile } from "@/components/glass"
import { matches } from "@/lib/translit"
import { toggleFavVach, useFavVachs, linkTo, useGlass } from "@/lib/store"
import { type Data, SAVED_VACHS, BOOK, asciiDigits, vachRoute, vachLabel, shortCode, lastVach, type ByVach, vachCount, titles, total, IMAGES } from "@/lib/data"
import { HeaderButtons } from "@/features/nav"
import { SearchInput } from "@/features/home"

/** Topics grouped by theme — students look for "something on anger", not for an alphabetical position. */
const TOPIC_GROUPS: [string, string[]][] = [
  ["ભગવાન", ["ભગવાનનું સ્વરૂપ તથા મહિમા", "ભગવાનનો નિશ્ચય", "ભગવાનનો આશ્રય", "ભગવાનની કૃપા", "ભગવાનનો રાજીપો",
    "ભગવાનનો સંબંધ તથા નિવાસ", "ભગવાનનાં ચરિત્ર", "ભગવાનનો દ્રોહ", "પ્રગટ ભગવાન અને પ્રગટ સંત", "ઉપાસના",
    "ઉપાસના - અવતારના અવતારી, સર્વોપરી (સ્વરૂપનિષ્ઠા)", "ઉપાસના - સાકાર નિષ્ઠા"]],
  ["ભક્તિ અને સાધના", ["ભક્તિ", "ભગવાનમાં પ્રીતિ", "ભગવાનનું ધ્યાન", "ભગવાનના સ્વરૂપમાં વૃત્તિ", "સેવા", "આત્મનિષ્ઠા",
    "આત્મનિષ્ઠા ને ભગવાનનું માહાત્મ્ય", "આત્મનિષ્ઠા ને વૈરાગ્ય", "વૈરાગ્ય", "સ્વધર્મ", "સ્વધર્મ - આજ્ઞા", "સ્વધર્મ - નિયમ",
    "સ્વધર્મ - નિષ્કામ", "પુરૂષ પ્રયત્ન", "એકાંતિક ભક્ત", "પૂર્ણકામપણું"]],
  ["સંત અને સત્સંગ", ["સંત સમાગમ", "સંતનો મહિમા", "મોટા પુરુષ", "સત્સંગ", "સત્સંગી", "ભક્તનો મહિમા", "ભગવાનનો ભક્ત",
    "પક્ષ", "ગુણ ગ્રહણ", "ત્યાગી (સાધુ)", "ગૃહસ્થ"]],
  ["દોષો અને ઉપાય", ["ક્રોધ", "માન", "ઈર્ષ્યા", "મત્સર", "લોભ", "મોહ", "કામ", "કામાદિક દોષો", "વાસના", "કપટ", "દંભ",
    "અવગુણ ગ્રહણ", "દ્રોહ", "કુસંગ", "સ્ત્રી પ્રસંગ", "માયિક પંચવિષય", "ઘાટ - સંકલ્પ", "સ્વભાવ (પ્રકૃતિ)", "દેહ અને દેહનાં સંબંધી"]],
  ["જીવન અને જ્ઞાન", ["કલ્યાણ", "આત્યંતિક કલ્યાણ (મોક્ષ)", "કર્મ (ને તેનું ફળ)", "પ્રારબ્ધ (પૂર્વસંસ્કાર)",
    "દેશકાળાદિક આઠ", "શાસ્ત્ર", "વિધિનિષેધ"]],
]

/**
 * Topics tab: themes as a sliding tab bar (idea: transitions.dev "Tabs sliding") over pill groups.
 * Tapping a tab scrolls to its group; scrolling moves the saffron pill. A topic pill opens that topic with all subtopics.
 */
export function TopicsPage({ data }: { data: Data }) {
  const placed = new Set(TOPIC_GROUPS.flatMap(([, ts]) => ts))
  const others = Object.keys(data).filter((t) => !placed.has(t)) // safety net if the data gains a topic
  return (
    <GroupedPage
      heading="બધા વિષયો"
      placeholder="વિષય શોધો… / English"
      groups={(query) => [...TOPIC_GROUPS, ...(others.length ? [["અન્ય", others] as [string, string[]]] : [])]
        .map(([name, ts]) => [name, ts.filter((t) => t in data && (!query || matches(t, query)))] as const)}
      tile={(t) => (
        <GlassTile key={t}>
        <a href={linkTo({ t })} className={TILE}>
          <span className="text-sm leading-snug font-medium">{t}</span>
          <span className="text-xs leading-relaxed text-muted-foreground tabular-nums">
            {data[t].length} પેટા વિષય<br />{total(data[t])} અમૃત બિંદુ
          </span>
        </a>
        </GlassTile>
      )}
    />
  )
}

/**
 * Vachanamrut tab: each section of the book opens with a painted banner, then its contents as rows
 * (number badge, title, amrut bindu count). Ones with no amrut bindu are greyed with "—".
 */
export function VachPage({ byVach }: { byVach: ByVach }) {
  const favs = useFavVachs()
  // coming back from a Vachanamrut: land on its row, not the top (after App's scroll-to-top on page change)
  useEffect(() => {
    const id = requestAnimationFrame(() => document.getElementById(`v${lastVach}`)?.scrollIntoView({ block: "center" }))
    return () => cancelAnimationFrame(id)
  }, [])
  const find = (query: string) => (n: number) => {
    if (!query) return true
    const [full, short, title] = vachLabel(Math.abs(n))
    // "loya 6" / "લોયા ૬": words match the name or title (English works too); a number must be this one exactly
    const [, words, num] = query.match(/^(.*?)\s*([0-9૦-૯]*)$/)!
    if (num && asciiDigits(short).replace(/\D/g, "") !== asciiDigits(num)) return false
    return !words || matches(`${full} ${title}`, words)
  }
  return (
    <GroupedPage
      heading="વચનામૃત"
      placeholder="નંબર કે નામ શોધો… (દા.ત. લોયા ૬)"
      list
      groups={(query) => [
        // your saved ones first (negative = a copy of the row; the book's row keeps the id)
        [SAVED_VACHS, favs.filter((n) => byVach.has(n)).map((n) => -n).filter(find(query))] as const,
        ...BOOK.map(([name, a, b]) => [name, Array.from({ length: b - a + 1 }, (_, k) => a + k)
          .filter((n) => titles[n] !== undefined || byVach.has(n)).filter(find(query))] as const),
      ]}
      banner={(name, ns, g) => {
        if (name === SAVED_VACHS)
          return (
            <h2 className="mb-1 flex items-baseline gap-2 text-sm font-semibold">
              <Heart className="size-3.5 self-center fill-rose-500 text-rose-500" /> સાચવેલાં વચનામૃત
              <span className="text-xs font-normal text-muted-foreground tabular-nums">{ns.length}</span>
            </h2>
          )
        const img = g % 2 ? IMAGES.sabha : IMAGES.manuscript
        const bindus = ns.reduce((sum, n) => sum + vachCount(byVach, n), 0)
        return (
          <div className="relative mb-2 h-28 overflow-hidden rounded-2xl border md:h-36">
            {/* the two paintings, cropped differently per section so neighbours don't repeat */}
            <img src={img.src} alt="" loading="lazy" className="absolute inset-0 size-full object-cover"
              style={{ objectPosition: `${[50, 20, 80, 35, 65][Math.floor(g / 2) % 5]}% ${[40, 25, 60, 30, 50][g % 5]}%` }} />
            <div className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-background/10" />
            <div className="absolute inset-x-4 bottom-3">
              <h2 className="font-serif text-xl leading-tight font-semibold tracking-tight md:text-2xl">{name}</h2>
              <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">{ns.length} વચનામૃત · {bindus} અમૃત બિંદુ</p>
            </div>
          </div>
        )
      }}
      tile={(item) => {
        const n = Math.abs(item)
        const [full, , title] = vachLabel(n)
        const c = vachCount(byVach, n)
        const fav = favs.includes(n)
        const body = (
          <>
            {/* the book's own short code: "ગ. પ્ર. ૧", "લો. ૬", "જે. ૨" */}
            <span className={cn("w-[3.75rem] shrink-0 text-sm leading-snug font-medium whitespace-nowrap tabular-nums", c ? "text-saffron" : "text-muted-foreground")}>
              {shortCode(full)}
            </span>
            <span className="block min-w-0 flex-1 truncate text-sm leading-snug">{title}</span>
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{c || "—"}</span>
          </>
        )
        const row = "flex min-h-14 items-center border-b border-foreground/[0.06]"
        return c ? (
          <div key={item} id={item > 0 ? `v${n}` : undefined} className={row}>
            <a href={linkTo({ t: vachRoute(n) })}
              className="press flex min-w-0 flex-1 items-center gap-3 self-stretch rounded-lg px-1 py-2 transition-colors duration-150 hover:bg-saffron-soft">{body}</a>
            <button onClick={() => toggleFavVach(n)} aria-pressed={fav} aria-label={fav ? "સાચવેલાંમાંથી કાઢો" : "વચનામૃત સાચવો"}
              className="press grid size-11 shrink-0 place-items-center rounded-full">
              <Heart className={cn("size-[18px] transition-colors duration-150", fav ? "fill-rose-500 text-rose-500" : "text-muted-foreground/50")} />
            </button>
          </div>
        ) : (
          <div key={item} id={item > 0 ? `v${n}` : undefined} aria-disabled className={cn(row, "gap-3 py-2 pr-11 pl-1 opacity-45")} title="આ વચનામૃતમાંથી અમૃત બિંદુ નથી">{body}</div>
        )
      }}
    />
  )
}

const TILE = "press flex min-h-24 flex-col justify-between gap-2 rounded-2xl border bg-card p-3.5 transition-colors duration-150 hover:border-saffron/50 hover:bg-saffron-soft"

/**
 * Grouped tiles under a sliding tab bar (idea: transitions.dev "Tabs sliding") — used by the Topics and Vachanamrut tabs.
 * Tapping a tab scrolls to its group; scrolling moves the saffron pill.
 */
function GroupedPage<T>({ heading, placeholder, groups: makeGroups, tile, banner, list }: {
  heading: string; placeholder: string; groups: (query: string) => (readonly [string, T[]])[]; tile: (item: T) => React.ReactNode
  banner?: (name: string, items: T[], g: number) => React.ReactNode // replaces the plain heading
  list?: boolean // rows instead of the 2-up grid
}) {
  const [q, setQ] = useState("")
  const [active, setActive] = useState(0)
  const query = q.trim()
  const groups = makeGroups(query).filter(([, ts]) => ts.length)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const strip = useRef<HTMLDivElement>(null)
  const glass = useGlass()
  const jumping = useRef(0) // while a tapped tab's scroll runs, scroll-spy stays out of the way

  // Scroll-spy: the active group is the last section whose heading has passed under the sticky header.
  useEffect(() => {
    const main = document.querySelector("main")!
    const update = () => {
      if (Date.now() < jumping.current) return
      const secs = Array.from(document.querySelectorAll<HTMLElement>("section[data-g]"))
      let g = 0
      for (const el of secs) if (el.getBoundingClientRect().top < 220) g = Number(el.dataset.g)
      // the last group is short and can never reach the top — at the very bottom, it's the one being read
      if (main.scrollTop + main.clientHeight >= main.scrollHeight - 8) g = secs.length - 1
      setActive(g)
    }
    update()
    main.addEventListener("scroll", update, { passive: true })
    return () => main.removeEventListener("scroll", update)
  }, [query])
  // Slide only the tab strip sideways. (scrollIntoView would also scroll the page and cancel a tapped tab's scroll.)
  useEffect(() => {
    const tab = tabs.current[active], el = strip.current
    if (tab && el) el.scrollTo({ left: tab.offsetLeft - (el.clientWidth - tab.offsetWidth) / 2, behavior: "smooth" })
  }, [active])
  const jump = (g: number) => {
    const main = document.querySelector("main")!, sec = document.getElementById(`g${g}`)
    if (!sec) return
    jumping.current = Date.now() + 700
    setActive(g)
    const dy = sec.getBoundingClientRect().top - strip.current!.parentElement!.getBoundingClientRect().bottom - 8 // just under the sticky header
    // a long smooth scroll takes seconds and feels broken — far sections jump, near ones glide
    main.scrollTo({ top: main.scrollTop + dy, behavior: Math.abs(dy) > main.clientHeight * 1.5 ? "instant" : "smooth" })
  }

  return (
    <div className="mx-auto max-w-5xl px-4 pb-10 md:px-10 md:pb-12">
      <div className="glow-header sticky top-0 z-10 -mx-4 px-4 pt-[calc(env(safe-area-inset-top,0px)+0.5rem)] pb-2 md:-mx-10 md:px-10 md:pt-8">
        <div className="flex min-h-12 items-center justify-between">
          <h1 className="text-base font-semibold tracking-tight md:font-serif md:text-3xl">{heading}</h1>
          <div className="md:hidden"><HeaderButtons themeOnly /></div>
        </div>
        <div className="relative isolate mt-1 md:mt-4 md:max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <SearchInput value={q} onChange={setQ} placeholder={placeholder} className="h-11 rounded-xl pl-9" />
        </div>
        {/* group tabs — the saffron pill slides between them */}
        <div ref={strip} className="relative isolate -mx-4 mt-3 flex gap-1 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0" role="tablist">
          {glass && <GlassLens value={active} />}
          {groups.map(([name], g) => (
            <button key={name} ref={(el) => void (tabs.current[g] = el)} role="tab" aria-selected={g === active}
              onClick={() => jump(g)}
              className={cn("press relative shrink-0 rounded-full px-3.5 py-2 text-sm whitespace-nowrap", !glass && "transition-colors duration-150",
                g === active ? "font-medium text-foreground" : "text-muted-foreground", g === active && glass && "[[data-glass-traveling]_&]:text-muted-foreground")}>
              {g === active && (glass
                ? <span data-glass-highlight className="absolute inset-0 rounded-full bg-saffron-soft [[data-glass-moving]_&]:opacity-0" />
                : <motion.span layoutId="topic-tab" className="absolute inset-0 rounded-full bg-saffron-soft" transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }} />)}
              <span className="relative">{name}</span>
            </button>
          ))}
        </div>
      </div>

      {groups.map(([name, ts], g) => (
        <section key={name} id={`g${g}`} data-g={g} className="scroll-mt-48 pt-5">
          {banner ? banner(name, ts, g) : (
            <h2 className="mb-3 flex items-baseline gap-2 text-sm font-semibold">
              {name} <span className="text-xs font-normal text-muted-foreground tabular-nums">{ts.length}</span>
            </h2>
          )}
          <div className={list ? "grid grid-cols-1 md:grid-cols-2 md:gap-x-8" : "grid grid-cols-2 gap-2 md:grid-cols-3"}>{ts.map(tile)}</div>
        </section>
      ))}
      {!groups.length && <p className="py-16 text-center text-sm text-muted-foreground">કંઈ મળ્યું નહીં</p>}
    </div>
  )
}
