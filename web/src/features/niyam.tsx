import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { X, ChevronDown, ArrowUpRight, Check } from "lucide-react"
import { type ByVach, guDigits, titles, vachItems, vachLabel, vachUrl } from "@/lib/data"
import { linkTo } from "@/lib/store"
import { quoteCode } from "@/lib/quoteLinks"
import { Deck } from "./deck"

const assignments = [75, 77, 78, 78, 78, 79]
const start = Date.UTC(2026, 11, 28)
const day = 86400000
function today() {
  const now = new Date()
  return Math.floor((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - start) / day)
}
const date = (d: number) => new Date(start + d * day)
const dayKey = (d: number) => "niyam:done:" + date(d).toISOString().slice(0, 10)
const title = (i: number) => vachLabel(assignments[i])[0] + (assignments[i] === 78 ? " · ભાગ " + guDigits(i - 1) : "")
const shortDate = (d: number) =>
  guDigits(date(d).getUTCDate()) + " " + ["જાન્યુ", "ફેબ્રુ", "", "", "", "", "", "", "", "", "", "ડિસે"][date(d).getUTCMonth()]
const range = (i: number) => shortDate(i * 7) + " – " + shortDate(i * 7 + 6)
const key = (id: number) => "niyam:2027-01:v2:" + id
const pending = new Map<number, Promise<void>>()
const texts = new Map<number, string[]>()
function cached(id: number): string[] | undefined {
  if (texts.has(id)) return texts.get(id)
  try {
    const rows = JSON.parse(localStorage.getItem(key(id)) || "null")
    if (Array.isArray(rows) && rows.length && rows.every((r) => typeof r === "string" && r.length)) texts.set(id, rows)
  } catch {
    /* Retry an incomplete download. */
  }
  return texts.get(id)
}
function download(id: number) {
  if (cached(id)) return
  if (!pending.has(id)) {
    const work = fetch("/niyam/" + id + ".json", { signal: AbortSignal.timeout(15000) })
      .then(async (r) => {
        if (!r.ok) return
        const rows = await r.json()
        if (!Array.isArray(rows) || !rows.length || !rows.every((r) => typeof r === "string" && r.length)) return
        texts.set(id, rows)
        localStorage.setItem(key(id), JSON.stringify(rows))
      })
      .catch(() => {})
      .finally(() => pending.delete(id))
    pending.set(id, work)
  }
  return pending.get(id)
}

export function useMonthlyReadings() {
  useEffect(() => {
    function sync() {
      if (today() < 42) for (const id of new Set(assignments)) download(id)
    }
    sync()
    window.addEventListener("online", sync)
    return () => window.removeEventListener("online", sync)
  }, [])
}

export function Niyam({ byVach }: { byVach: ByVach }) {
  const [d, setDay] = useState(today)
  const [screen, setScreen] = useState<number | "month" | null>(null)
  const [done, setDone] = useState(() => !!localStorage.getItem(dayKey(d)))
  const week = Math.max(0, Math.floor(d / 7))
  useEffect(() => {
    const check = () => {
      const n = today()
      if (n !== d) {
        setDay(n)
        setScreen(null)
      }
      setDone(!!localStorage.getItem(dayKey(n)))
    }
    const timer = setInterval(check, 30000)
    window.addEventListener("focus", check)
    return () => {
      clearInterval(timer)
      window.removeEventListener("focus", check)
    }
  }, [d])
  useEffect(() => {
    if (screen === null) return
    const close = () => setScreen(null)
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) close()
    }
    window.addEventListener("hashchange", close)
    window.addEventListener("keydown", escape)
    return () => {
      window.removeEventListener("hashchange", close)
      window.removeEventListener("keydown", escape)
    }
  }, [screen])
  if (week >= assignments.length) return null
  function toggle() {
    if (today() !== d) return
    if (done) localStorage.removeItem(dayKey(d))
    else localStorage.setItem(dayKey(d), "1")
    setDone(!done)
  }
  return (
    <section className="mx-auto mb-4 max-w-xl">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">નિત્ય નિયમ વચનામૃત</h2>
        <button className="flex min-h-11 items-center gap-1 text-sm text-saffron" onClick={() => setScreen("month")}>
          જાન્યુઆરી ૨૦૨૭ <ChevronDown size={16} />
        </button>
      </div>
      <button
        onClick={() => setScreen(week)}
        className="relative block w-full overflow-hidden rounded-3xl border border-[#e9cda6] bg-linear-to-br from-[#fff9ef] to-[#ffedd1] p-4 text-left text-[#332317] dark:border-[#674627] dark:from-[#372718] dark:to-[#291c12] dark:text-[#ffedda]"
      >
        <img
          alt=""
          src="/img/manuscript.webp"
          className="absolute top-0 right-0 h-1/2 w-1/2 object-cover opacity-25 [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_74%)]"
        />
        <span className="text-sm">
          {d < 0 ? "આગામી નિયમ" : "આ અઠવાડિયે"} · {range(week)}
        </span>
        <strong className="mt-2 block font-serif text-2xl">{title(week)}</strong>
        <span>{titles[assignments[week]]}</span>
        <span className="my-3 flex justify-between border-t pt-3">
          {["સોમ", "મંગળ", "બુધ", "ગુરુ", "શુક્ર", "શનિ", "રવિ"].map((name, i) => {
            const n = week * 7 + i
            const read = n === d ? done : !!localStorage.getItem(dayKey(n))
            return (
              <span key={name} className="grid justify-items-center gap-1 text-xs">
                {name}
                <span
                  className={
                    "grid size-8 place-items-center rounded-full text-sm " +
                    (read ? "bg-green-800 text-white" : n === d ? "bg-[#a6430b] text-white" : "")
                  }
                >
                  {read ? "✓" : guDigits(date(n).getUTCDate())}
                </span>
              </span>
            )
          })}
        </span>
        <span
          className={"block rounded-xl p-3 text-center font-semibold text-white " + (done ? "bg-green-800" : "bg-[#a6430b]")}
        >
          {d < 0 ? "આગામી વાંચન જુઓ" : done ? "✓ આજે વાંચ્યું" : "આજનું નિયમ વચનામૃત વાંચો"} →
        </span>
      </button>
      {screen !== null &&
        createPortal(
          <div
            className="fixed inset-0 z-[45] grid place-items-center bg-black/55 px-3 pt-[max(12px,env(safe-area-inset-top))] pb-[max(12px,env(safe-area-inset-bottom))]"
            onClick={(e) => {
              if (e.target === e.currentTarget) setScreen(null)
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="નિત્ય નિયમ"
              className={
                "flex min-h-0 w-full max-w-xl flex-col overflow-hidden rounded-3xl bg-background p-4 text-foreground " +
                (screen === "month" ? "max-h-full" : "h-full")
              }
            >
              <div className="flex items-center justify-between font-semibold">
                {screen === "month" ? "જાન્યુઆરી ૨૦૨૭" : "નિત્ય નિયમ · " + range(screen)}
                <button
                  autoFocus
                  aria-label="બંધ કરો"
                  className="grid size-10 place-items-center"
                  onClick={() => setScreen(null)}
                >
                  <X size={20} />
                </button>
              </div>
              {screen === "month" ? (
                <div className="overflow-auto">
                  {assignments.map((_, i) => (
                    <button
                      key={i}
                      className={
                        "flex w-full justify-between gap-2 border-t py-4 text-sm " +
                        (i === week ? "font-semibold text-saffron" : "")
                      }
                      onClick={() => setScreen(i)}
                    >
                      <span>{range(i)}</span>
                      {title(i)}
                    </button>
                  ))}
                </div>
              ) : (
                <Reader index={screen} byVach={byVach} done={done} toggle={week === screen && d >= 0 ? toggle : undefined} />
              )}
            </div>
          </div>,
          document.body,
        )}
    </section>
  )
}

function Reader({ index, byVach, done, toggle }: { index: number; byVach: ByVach; done: boolean; toggle?: () => void }) {
  const id = assignments[index]
  const [rows, setRows] = useState(() => cached(id))
  const [missing, setMissing] = useState(!rows && !navigator.onLine)
  const [cards, setCards] = useState(missing)
  const items = vachItems(byVach.get(id)!)
  useEffect(() => {
    let live = true
    async function load() {
      await download(id)
      if (!live) return
      const result = cached(id)
      setRows(result)
      setMissing(!result)
      if (!result) setCards(true)
    }
    load()
    window.addEventListener("online", load)
    return () => {
      live = false
      window.removeEventListener("online", load)
    }
  }, [id])
  return (
    <>
      <div className="my-2 flex rounded-xl bg-muted p-1">
        {[missing, !missing].map((value) => (
          <button
            key={String(value)}
            aria-pressed={cards === value}
            onClick={() => setCards(value)}
            className="flex-1 rounded-lg py-2.5 text-sm text-muted-foreground aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-sm"
          >
            {value ? "અમૃત બિંદુ" : "સંપૂર્ણ વચનામૃત"}
          </button>
        ))}
      </div>
      {missing && (
        <p className="rounded-xl bg-muted p-2 text-sm">
          સંપૂર્ણ વચનામૃત ડાઉનલોડ કરવા ઇન્ટરનેટ સાથે એક વાર ઍપ ખોલો. ત્યાં સુધી અમૃત બિંદુ વાંચી શકો છો.
        </p>
      )}
      <div className={cards ? "hidden" : "flex min-h-0 flex-1 flex-col"}>
        <div className="min-h-0 flex-1 overflow-auto overscroll-contain px-1 [scrollbar-width:thin]">
          <header className="py-4 text-center">
            <strong className="text-sm text-saffron">વચનામૃત {title(index)}</strong>
            <h2 className="mt-1 font-serif text-xl font-semibold">{titles[id]}</h2>
            {id === 78 && <small>અહીં ગઢડા પ્રથમ ૭૮નો સંપૂર્ણ પાઠ છે.</small>}
          </header>
          {rows ? (
            <>
              {rows.map((p, i) => (
                <p key={i} className="mb-5 indent-[2em] font-serif text-lg leading-[1.9] whitespace-pre-line">
                  {p}
                </p>
              ))}
              <footer className="pb-6 text-center text-saffron">ઇતિ વચનામૃતમ્॥ {guDigits(id === 79 ? 1 : id)}॥</footer>
            </>
          ) : missing ? null : (
            "વાંચન લાવી રહ્યા છીએ…"
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-2 border-t py-2 text-sm">
          <span>{toggle ? shortDate(today()) : range(index)}</span>
          <a className="inline-flex items-center gap-1 whitespace-nowrap text-saffron underline" href={vachUrl(id)} target="_blank" rel="noreferrer">
            મૂળ પાઠ · Anirdesh <ArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
          </a>
        </div>
        {!toggle && rows && <PersonalRead key={id} id={id} />}
        {toggle && rows && (
          <button
            aria-pressed={done}
            onClick={toggle}
            className="rounded-xl bg-[#a6430b] p-3 font-semibold text-white aria-pressed:bg-green-800"
          >
            {done ? "✓ આજે વાંચ્યું · રદ કરો" : "આજનું વાંચન પૂર્ણ કર્યું"}
          </button>
        )}
      </div>
      {cards && (
        <div className="-mx-4 flex min-h-0 flex-1 flex-col">
          <Deck
            items={items}
            start={0}
            onIndex={() => {}}
            label={(it) => it.topic + " › " + it.sub}
            link={(n) => linkTo({ a: quoteCode(items[n].quote) })}
          />
        </div>
      )}
    </>
  )
}

// Reading ahead never completes a scheduled day.
function PersonalRead({ id }: { id: number }) {
  const key = "read:full:" + id
  const [count, setCount] = useState(() => Number(localStorage.getItem(key) || 0))
  const [confirmed, setConfirmed] = useState(false)
  useEffect(() => {
    if (!confirmed) return
    const timer = window.setTimeout(() => setConfirmed(false), 1500)
    return () => clearTimeout(timer)
  }, [confirmed])
  return (
    <button
      className="flex items-center justify-center gap-2 rounded-xl bg-[#a6430b] p-3 font-semibold text-white disabled:bg-green-800"
      disabled={confirmed}
      aria-live="polite"
      onClick={() => {
        localStorage.setItem(key, String(count + 1))
        setCount(count + 1)
        setConfirmed(true)
      }}
    >
      {confirmed && <Check className="size-5" aria-hidden="true" />}
      {count ? guDigits(count) + " વાર વાંચ્યું" + (confirmed ? "" : " · ફરી વાંચ્યું") : "મેં વાંચ્યું"}
    </button>
  )
}
