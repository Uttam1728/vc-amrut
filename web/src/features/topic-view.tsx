import {ReaderBack} from "./reader-back"
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { Share, LoaderCircle, ArrowUpRight, BookOpen, ChevronLeft, ChevronRight, FileDown, Heart, ListPlus } from "lucide-react"
import { cn } from "@/lib/utils"
import { pdfFile, printPdf, sharePdf, wantsPdfFile } from "@/lib/print"
import { quoteCode } from "@/lib/quoteLinks"
import { type Item, type Route, type BookId, reorderList, reorderSaved, linkTo, nav, quoteKey } from "@/lib/store"
import { writtenOn } from "@/lib/brahmavidya"
import { type Section, TODAY, FAV, SAVED, ALL, VACHS, isPrakaran, vachNo, vachLabel, setLastVach, refName, titles, vachUrl, sectionCount, useDesktop, isSD, isBV, dayOf, onThisDay, L, parts, prakaranRoute } from "@/lib/data"
import { HeaderButtons } from "@/features/nav"
import { Picker, SheetPicker } from "@/features/pickers"
import { QuoteCard } from "@/features/quote-card"
import { Deck } from "@/features/deck"

export function TopicView({ title, sections, route, pickerItems, pickerCount, savedFilter }: {
  title: string; sections: Section[]; route: Route; pickerItems: string[]; pickerCount: (t: string) => number | null
  savedFilter?: [BookId | "all", (b: BookId | "all") => void] // Saved only: which book's saved quotes to show
}) {
  const desktop = useDesktop()
  const inAll = sections.filter((s) => !s.vach) // saved Vachanamruts are picked one at a time, never mixed into "all"
  const sub = route.s && sections.some((s) => s.name === route.s) ? route.s : !inAll.length && sections.length ? sections[0].name : null
  const shown = sub ? sections.filter((s) => s.name === sub) : inAll
  const ready = sections.every((s) => s.items)
  const vno = vachNo(title) // one Vachanamrut: the second picker filters by topic
  const chapter = isPrakaran(title)
  const back = <ReaderBack index={!!vno}/>
  const dedupe = (its: Item[]) => [...new Map(its.map((i) => [quoteKey(i.quote), i])).values()] // a quote can sit under two topics
  const items = vno && !sub ? dedupe(shown.flatMap((s) => s.items ?? [])) : shown.flatMap((s) => s.items ?? [])
  const allCount = vno ? dedupe(sections.flatMap((s) => s.items ?? [])).length : sectionCount(inAll)
  const target = chapter ? route.q ?? (items.findIndex(it => it.quote.vachno === vno) + 1) : route.q
  const initialVach = items[(target ?? 1) - 1]?.quote.vachno ?? vno
  useEffect(() => {
    if (vno) setLastVach(initialVach)
  }, [vno, initialVach])
  const link = (n: number) => items[n].quote.vachno<0 ? location.origin+"/yogi-gita?deck="+(title===TODAY?"today":pickerItems.indexOf(title))+"&n="+n : linkTo({ a: quoteCode(items[n].quote) })
  const [vachFull, , vachTitle] = vno ? vachLabel(vno) : ["", "", ""]
  const heading = chapter ? sections[0].name : title === TODAY ? L().today : title === SAVED ? "સાચવેલાં" : vno ? `${L().name} ${vachFull}` : title
  const meta =
    title === TODAY ? new Date().toLocaleDateString("gu-IN-u-nu-gujr", { day: "numeric", month: "long", year: "numeric" })
    : vno ? (chapter ? `${allCount} ${L().unit}` : `${vachTitle} · ${sections.length} વિષય · ${allCount} ${L().unit}`)
    : `${sections.length === 1 && (isSD(sections[0].items?.[0]?.quote.vachno ?? 0) || isBV(sections[0].items?.[0]?.quote.vachno ?? 0)) ? sections[0].name : `${sections.length} ${L().sub}`} · ${sectionCount(sections)} ${L().unit}`
  const subLabel = title === SAVED ? "યાદી" : vno ? "વિષય" : L().sub
  // the line under the reference on each card, same on phone and desktop: what the picker doesn't already say
  const cardLabel = (it: Item) =>
    isBV(it.quote.vachno) ? (title === TODAY || title === SAVED ? it.topic : dayOf(it.quote.no)) :
    vno ? (sub ? it.sub : `${it.topic} › ${it.sub}`) : title === SAVED || (title === TODAY && !sub) ? `${it.topic} › ${it.sub}` : sub ? undefined : it.sub
  // Swamini Vato cards already hold the whole vat, so there's no "read in full" link
  const fullText = vno > 0 && !chapter && (
    <a href={vachUrl(vno)} target="_blank" rel="noreferrer" aria-label="પૂરું વચનામૃત વાંચો" data-tip="પૂરું વચનામૃત વાંચો"
      className="press inline-flex h-11 min-w-11 items-center justify-center gap-1 rounded-full px-2.5 text-sm text-muted-foreground hover:text-foreground md:h-8 md:border md:px-3">
      <BookOpen className="size-4" /><span className="hidden md:inline">પૂરું વચનામૃત</span><ArrowUpRight className="hidden size-3.5 opacity-60 md:inline" />
    </a>
  )

  const empty =
    title === SAVED && !sections.length && savedFilter?.[0] !== "all" && savedFilter?.[0] !== undefined ? (
      <Empty>{BOOK_NAMES[savedFilter[0]]}માંથી હજી કંઈ સાચવ્યું નથી. બીજા ગ્રંથમાં સાચવેલાં જોવા ઉપર “બધાં” દબાવો.</Empty>
    ) : title === SAVED && !sections.length ? (
      <Empty>
        હજી કંઈ સાચવ્યું નથી. {L().one} પર <Heart className="inline size-4 align-[-2px]" /> દબાવો (કે કાર્ડ પર બે વાર ટૅપ કરો), અથવા{" "}
        <ListPlus className="inline size-4 align-[-2px]" /> થી તમારી પોતાની યાદી બનાવો — દા.ત. “પરીક્ષા”. બધું આ ફોનમાં જ સચવાય છે.
      </Empty>
    ) : !ready ? (
      <Empty>આ વિષયનાં અમૃત બિંદુ હજી એકઠાં થાય છે. થોડી વારમાં ફરી ખોલો.</Empty>
    ) : null

  // PDF of exactly what's selected: the whole topic, one subtopic, Favorites, or one of your lists.
  // phones get a PDF file (print doesn't work in home-screen apps); computers get the print dialog's Save as PDF
  const exportPdf = () => {
    const doc = {
      title: heading,
      subtitle: sub ?? (sections.length > 1 ? (title === SAVED ? "બધી યાદીઓ" : "બધા પેટા વિષયો") : undefined),
      site: location.host,
      sections: shown.map((s) => ({
        name: shown.length > 1 ? s.name : undefined,
        quotes: (s.items ?? []).map((it) => ({
          reference: refName(it.quote),
          title: titles[it.quote.vachno],
          where: title === SAVED || title === TODAY || vno ? `${it.topic} › ${it.sub}` : undefined,
          text: it.quote.text,
          shlok: it.quote.shlok,
        })),
      })),
    }
    return wantsPdfFile() ? pdfFile(doc) : printPdf(doc)
  }
  const pdfButton = title!=="હસ્તલિખિત પત્ર" && !empty && <PdfButton onExport={exportPdf} />

  const bar = (
    <div className="glow-header sticky top-0 z-10 pt-[env(safe-area-inset-top,0px)]">
      <div className="flex min-h-12 items-center justify-between gap-2 pt-1.5 pr-1 pl-4">
        <div className="flex min-w-0 items-center">{back}
        {title === TODAY ? (
          <p className="truncate text-base font-semibold tracking-tight">
            {L().today} <span className="font-normal text-muted-foreground">· {new Date().toLocaleDateString("gu-IN-u-nu-gujr", { day: "numeric", month: "long" })}</span>
          </p>
        ) : chapter && (isSD(vno) || isBV(vno)) ? (
          <SheetPicker asTitle label={isBV(vno) ? "વર્ષ" : "શ્લોક"} items={parts().map(([n]) => n)} value={heading} onChange={(n) => nav({ t: prakaranRoute(parts().find(([x]) => x === n)![1]) })} count={() => null} />
        ) : vno ? (
          <div className="flex min-w-0 items-center"><p className="min-w-0 truncate text-base font-semibold tracking-tight">
            {chapter ? heading : vachFull} {!chapter && <span className="font-normal text-muted-foreground">· {vachTitle}</span>}
          </p></div>
        ) : (
          <SheetPicker asTitle label={L().unit === "પાઠ" ? "વર્ષ" : "વિષય"} items={pickerItems} value={title} onChange={(t) => location.pathname==="/yogi-gita" ? location.replace("/yogi-gita?deck="+pickerItems.indexOf(t)+(history.state?.fromReaderList?"&fromList":"")) : nav({ t })} count={pickerCount} />
        )}
        </div>
        <div className="flex shrink-0 items-center">{fullText}{pdfButton}<HeaderButtons /></div>
      </div>
      {savedFilter && <div className="px-4 pt-1 pb-1"><SavedFilter value={savedFilter} /></div>}
      {title !== TODAY && sections.length > 1 && (
      <div className="px-4 pt-1 pb-1">
        <SheetPicker
          label={subLabel}
          items={[...(inAll.length ? [ALL] : []), ...sections.map((s) => s.name)]}
          value={sub ?? ALL}
          onChange={(v) => nav({ t: route.t, s: v === ALL ? undefined : v })}
          count={(n) => (n === ALL ? allCount : (sections.find((s) => s.name === n)?.items?.length ?? null))}
        />
      </div>
      )}
    </div>
  )

  if (!desktop)
    return (
      <div className="flex h-full flex-col">
        {bar}
        {empty ?? (
          <Deck
            key={`${sub}|${items.length}`} // reset when the deck changes size (e.g. un-saving in Saved)
            items={items}
            start={(target ?? 1) - 1}
            onIndex={(n) => {
              if(items[n].quote.vachno<0){localStorage.ygLast=items[n].quote.vach;history.replaceState({fromReaderList:history.state?.fromReaderList||new URLSearchParams(location.search).has("fromList")},"",link(n));return}
              if (chapter) setLastVach(items[n].quote.vachno)
              nav({ t: route.t, s: sub ?? undefined, q: n + 1 }, true)
            }}
            link={link}
            // Saved's second picker chooses a list, not a subtopic, so there the card always says where the quote is from.
            onReorder={title === SAVED && sub && !shown[0]?.vach ? (next) => (sub === FAV ? reorderSaved(next) : reorderList(sub, next)) : undefined}
            label={title === TODAY && onThisDay(items) ? (it) => writtenOn(it.quote.vachno) : cardLabel}
          />
        )}
      </div>
    )

  // Desktop: the sidebar picks the topic, so no topic dropdown here. Heading reads topic → subtopic;
  // the right rail lists every subtopic (scroll-spy on "all", jump between them when one is open).
  const idx = sub ? sections.findIndex((s) => s.name === sub) : -1
  const subHref = (name?: string) => linkTo(name ? { t: route.t!, s: name } : { t: route.t! })
  return (
    <div key={sub ?? ""} className="enter mx-auto flex max-w-6xl gap-14 px-10 py-12 short:gap-8 short:px-6 short:py-4">
      <article className="max-w-3xl min-w-0 flex-1">
        <header className="mb-10 short:mb-4">
          {location.pathname === "/yogi-gita" && <a href="/yogi-gita#topics" className="inline-flex items-center gap-2"><ChevronLeft /> વિભાગો</a>}
          {sub ? (
            <a href={subHref()} className="press inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
              <ChevronLeft className="size-4" /> {heading}
            </a>
          ) : vno > 0 && (
            <a href={linkTo({ t: VACHS })} className="press inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
              <ChevronLeft className="size-4" /> બધાં {L().pages}
            </a>
          )}
          <h2 className="mt-1 font-serif text-4xl leading-tight font-semibold tracking-tight short:text-2xl">{sub ?? heading}</h2>
          {savedFilter && <div className="mt-4 max-w-md"><SavedFilter value={savedFilter} /></div>}
          <div className="mt-3 flex items-center gap-3 short:mt-1.5">
            <p className="text-sm text-muted-foreground tabular-nums">
              {sub ? `${subLabel} ${idx + 1} / ${sections.length} · ${items.length} ${L().unit}` : meta}
            </p>
            {!empty && <PdfButton onExport={exportPdf} labelled />}
            {fullText}
          </div>
          {sections.length > 1 && title !== TODAY && (
            <div className="mt-6 max-w-md short:mt-3">
              <Picker
                label={subLabel}
                items={[...(inAll.length ? [ALL] : []), ...sections.map((s) => s.name)]}
                value={sub ?? ALL}
                onChange={(v) => nav({ t: route.t, s: v === ALL ? undefined : v })}
                count={(n) => (n === ALL ? allCount : (sections.find((s) => s.name === n)?.items?.length ?? null))}
              />
            </div>
          )}
        </header>
        {empty ?? <DesktopList sections={sections} shown={shown} target={target}
          label={(it) => (isBV(it.quote.vachno) && title !== TODAY && title !== SAVED ? undefined : cardLabel(it))} // the reference already has the date
          single={!!sub || sections.length === 1} />}
        {sub && (
          <nav className="mt-16 grid grid-cols-2 gap-3 border-t pt-8">
            {[sections[idx - 1], sections[idx + 1]].map((s, n) =>
              s ? (
                <a key={s.name} href={subHref(s.name)}
                  className={cn("press group flex flex-col gap-1 rounded-2xl border p-4 transition-colors duration-150 hover:border-foreground/20", n === 1 && "col-start-2 items-end text-right")}>
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    {n === 0 ? <><ChevronLeft className="size-3.5" /> પાછલો</> : <>આગલો <ChevronRight className="size-3.5" /></>}
                  </span>
                  <span className="text-base font-medium">{s.name}</span>
                </a>
              ) : null,
            )}
          </nav>
        )}
      </article>
      {!empty && sections.length > 1 && <OnThisPage sections={sections} sub={sub} href={subHref} />}
    </div>
  )
}

/**
 * PDF button with visible states (ideas: transitions.dev "Text states swap" + "Success check"):
 * icon → "PDF બને છે…" with a spinner → drawn ✓ "PDF તૈયાર" when the print window closes → back to the icon.
 * The pill grows/shrinks smoothly (layout) and each state crossfades with a little blur.
 */
function PdfButton({ onExport, labelled }: { onExport: () => Promise<void | File>; labelled?: boolean }) {
  const [state, setState] = useState<"idle" | "making" | "ready" | "done">("idle")
  const file = useRef<File | null>(null)
  const finish = () => { setState("done"); setTimeout(() => setState("idle"), 1800) }
  const go = async () => {
    if (state === "ready" && file.current) { await sharePdf(file.current, true); file.current = null; return finish() } // the tap iPhone asks for
    if (state !== "idle") return
    setState("making")
    const made = await onExport().catch(() => undefined)
    // Phones: open the share sheet right away; if the phone says it needs a fresh tap (iPhone), wait for one.
    if (made instanceof File && (await sharePdf(made)) === "needs-tap") { file.current = made; setState("ready"); setTimeout(() => setState((s) => (s === "ready" ? "idle" : s)), 30_000); return }
    finish()
  }
  return (
    <motion.button
      layout
      onClick={go}
      aria-label="PDF બનાવો · Save as PDF"
      data-tip={labelled ? undefined : "PDF બનાવો"}
      transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
      className={cn(
        "press inline-flex items-center justify-center overflow-hidden rounded-full text-muted-foreground",
        labelled ? "h-8 border px-3 text-sm" : "h-11 min-w-11 px-2.5 md:h-9 md:min-w-9",
        state !== "idle" && "bg-saffron-soft text-foreground",
      )}
      style={{ borderRadius: 999 }}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={state}
          initial={{ opacity: 0, y: 4, filter: "blur(4px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0, y: -4, filter: "blur(4px)" }}
          transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
          className="flex items-center gap-1.5 whitespace-nowrap"
          aria-live="polite"
        >
          {state === "idle" && <><FileDown className={labelled ? "size-3.5" : "size-5"} />{labelled && "PDF"}</>}
          {state === "making" && <><LoaderCircle className="size-4 animate-spin text-saffron" /><span className="text-sm">PDF બને છે…</span></>}
          {state === "ready" && <><Share className="size-4 text-saffron" /><span className="text-sm">PDF ખોલો</span></>}
          {state === "done" && (
            <>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" className="size-4 text-saffron" aria-hidden>
                <motion.path d="M5 12.5l4.5 4.5L19 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }} />
              </svg>
              <span className="text-sm">PDF તૈયાર</span>
            </>
          )}
        </motion.span>
      </AnimatePresence>
    </motion.button>
  )
}

const BOOK_NAMES = { vach: "વચનામૃત", sv: "સ્વામીની વાતો", sd: "સત્સંગ દીક્ષા", bv: "બ્રહ્મવિદ્યાનો પાઠ" }

/** Saved: બધાં / વચનામૃત / સ્વામીની વાતો / સત્સંગ દીક્ષા — starts on the book you're in; only changes this list. */
function SavedFilter({ value: [on, set] }: { value: [BookId | "all", (b: BookId | "all") => void] }) {
  const opts = [["all", "બધાં"], ...Object.entries(BOOK_NAMES)] as [BookId | "all", string][]
  return (
    <div role="radiogroup" aria-label="ગ્રંથ · Book" className="saved-filter flex overflow-x-auto rounded-full bg-muted p-1 text-sm">
      {opts.map(([b, label]) => (
        <button key={b} role="radio" aria-checked={on === b} onClick={() => (set(b), nav({ t: SAVED }, true))}
          className={cn("press flex-1 rounded-full px-3 py-1.5 whitespace-nowrap transition-colors duration-150",
            on === b ? "bg-background font-medium text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>
          {label}
        </button>
      ))}
    </div>
  )
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="empty-reading m-4 rounded-3xl border p-6 text-sm leading-relaxed text-muted-foreground md:m-0">{children}</p>
}

function DesktopList({ sections, shown, target, single, label }: {
  sections: Section[]; shown: Section[]; target?: number; single: boolean; label?: (it: Item) => string | undefined
}) {
  const [flash, setFlash] = useState<number | undefined>(target)

  // Deep link to a card: bring it into view and briefly ring it so the eye finds it.
  useEffect(() => {
    if (!target) return
    document.getElementById(`c${target}`)?.scrollIntoView({ block: "center" })
    const t = setTimeout(() => setFlash(undefined), 1600)
    return () => clearTimeout(t)
  }, [target])

  let n = 0
  return (
    <div className="space-y-16">
      {shown.map((s) => {
        const i = sections.indexOf(s)
        return (
          <section key={s.name} id={`s${i}`} data-i={i} className="scroll-mt-24">
            {!single && (
              <h3 className="mb-6 flex items-baseline gap-3 text-lg font-semibold">
                <span className="text-xs font-normal text-muted-foreground tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                <a href={linkTo({ t: s.items?.[0]?.topic ?? "", s: s.name })} className="hover:underline">{s.name}</a>
              </h3>
            )}
            <div className="space-y-4">
              {s.items!.map((it) => {
                const k = n++
                return <QuoteCard key={quoteKey(it.quote)} id={`c${k + 1}`} item={it} where={label?.(it) ? [label(it)!] : undefined} url={linkTo({ a: quoteCode(it.quote) })} flash={flash === k + 1} />
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
}

/** Desktop rail. The marker slides to the subtopic being read (scroll-spy). */
function OnThisPage({ sections, sub, href }: { sections: Section[]; sub: string | null; href: (s: string) => string }) {
  const [spy, setActive] = useState(0)
  const active = sub ? sections.findIndex((s) => s.name === sub) : spy
  const [mark, setMark] = useState({ top: 0, height: 0 })
  const lis = useRef<(HTMLLIElement | null)[]>([])

  useEffect(() => {
    if (sub) return
    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries.filter((e) => e.isIntersecting).map((e) => Number((e.target as HTMLElement).dataset.i))
        if (hit.length) setActive(Math.min(...hit))
      },
      { root: document.querySelector("main"), rootMargin: "-96px 0px -70% 0px" },
    )
    document.querySelectorAll("section[data-i]").forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [sections, sub])

  useLayoutEffect(() => {
    const li = lis.current[active]
    if (li) setMark({ top: li.offsetTop, height: li.offsetHeight })
  }, [active])

  return (
    <aside className="sticky top-28 hidden max-h-[calc(100dvh-8rem)] w-56 shrink-0 self-start overflow-y-auto xl:block">
      <p className="mb-3 text-xs font-medium tracking-wide text-muted-foreground uppercase">{sub ? "બધા પેટા વિષયો" : "આ પાના પર"}</p>
      <ul className="relative space-y-2 border-l text-sm">
        <span
          aria-hidden
          className="absolute top-0 -left-px w-px bg-saffron transition-[transform,height] duration-200 ease-(--ease-out)"
          style={{ transform: `translateY(${mark.top}px)`, height: mark.height }}
        />
        {sections.map((s, i) => (
          <li key={s.name} ref={(el) => void (lis.current[i] = el)}>
            <a
              href={sub ? href(s.name) : `#s${i}`}
              onClick={sub ? undefined : (e) => (e.preventDefault(), document.getElementById(`s${i}`)?.scrollIntoView({ behavior: "smooth" }))}
              className={cn(
                "block pl-3 leading-snug transition-colors duration-150",
                i === active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {s.name}
            </a>
          </li>
        ))}
      </ul>
    </aside>
  )
}

// ── Quote card + actions ─────────────────────────────────────────────────────
