import { motion } from "motion/react"
import { Settings2, BookOpen, CalendarDays, House, Minus, Moon, Plus, Search, Bookmark, ScrollText, Sun, PanelLeftOpen } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { GlassLens } from "@/components/liquid-glass/glass-lens"
import { GlassPanelLayer } from "@/components/glass"
import { setTextSize, linkTo, toggleTheme, useDark, useTextSize, TEXT_SIZES, toggleGlass, useGlass, useBook } from "@/lib/store"
import { HOME, TOPICS, TODAY, SAVED, VACHS, vachNo, L } from "@/lib/data"
import {load,selectBook} from "../library"
import { ReminderSwitch } from "@/features/reminder"

/** Phone navigation lives at the bottom, in thumb reach. Topics count as "Home" — that's where you pick them. */
export function TabBar({ current }: { current: string }) {
  // Each tab is highlighted only where it leads: Home = the home page, Topics = any topic you're reading.
  // Today lives on Home (the carousel), so Home stays lit there.
  const active = current === HOME || current === SAVED ? current : current === TODAY ? (location.pathname==="/yogi-gita"?VACHS:HOME) : current === VACHS || vachNo(current) ? VACHS : TOPICS
  const tabs = [
    [HOME, House, "હોમ"],
    [TOPICS, BookOpen, location.pathname==="/yogi-gita"?"વિભાગો":"વિષયો"],
    [VACHS, location.pathname==="/yogi-gita"?CalendarDays:ScrollText, L().tab],
    [SAVED, Bookmark, "સાચવેલાં"],
  ] as const
  const glass = useGlass()
  // Liquid glass (⚙): the bar is a pane of glass and the selection travels as a lens.
  if (glass)
    return (
      <nav data-glass-host="" className="fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom,0px)+0.5rem)] z-40 rounded-[1.6rem] p-1 md:hidden">
        <GlassPanelLayer clear />
        <div role="tablist" className="relative isolate flex">
        <GlassLens value={active} />
        {tabs.map(([t, Icon, label]) => {
          const on = t === active
          return (
            <a key={t} role="tab" aria-selected={on} href={location.pathname==="/yogi-gita" ? "/yogi-gita"+(t===HOME?"":String(t)===TOPICS?"#topics":t===SAVED?"#saved":"?deck=today") : t === HOME ? "#" : linkTo({ t })} aria-current={on ? "page" : undefined}
              className={cn("press relative flex flex-1 flex-col items-center py-1.5 text-[0.6875rem] leading-tight", on ? "text-foreground [[data-glass-traveling]_&]:text-muted-foreground" : "text-muted-foreground")}>
              {on && <span data-glass-highlight className="absolute inset-0 rounded-[1.4rem] bg-saffron-soft [[data-glass-moving]_&]:opacity-0" />}
              <Icon className={cn("relative size-5", on && "text-saffron", on && t === SAVED && "fill-current")} strokeWidth={on ? 2.2 : 1.8} />
              <span className="relative">{label}</span>
            </a>
          )
        })}
        </div>
      </nav>
    )
  return (
    // Floating "liquid glass" bar: frosted, slightly saturated, with a hairline highlight on top.
    <nav className="fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom,0px)+0.5rem)] z-40 flex rounded-[1.6rem] border border-foreground/10 bg-background/60 p-1 shadow-[0_10px_30px_-8px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-xl backdrop-saturate-150 md:hidden">
      {tabs.map(([t, Icon, label]) => {
        const on = t === active
        return (
          <a
            key={t}
            href={location.pathname==="/yogi-gita" ? "/yogi-gita"+(t===HOME?"":String(t)===TOPICS?"#topics":t===SAVED?"#saved":"?deck=today") : t === HOME ? "#" : linkTo({ t })}
            aria-current={on ? "page" : undefined}
            className={cn("press relative flex flex-1 flex-col items-center py-1.5 text-[0.6875rem] leading-tight transition-colors duration-150", on ? "text-foreground" : "text-muted-foreground")}
          >
            {on && <motion.span layoutId="tab" className="absolute inset-0 rounded-[1.4rem] bg-saffron-soft" transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }} />}
            <Icon className={cn("relative size-5", on && "text-saffron", on && t === SAVED && "fill-current")} strokeWidth={on ? 2.2 : 1.8} />
            <span className="relative">{label}</span>
          </a>
        )
      })}
    </nav>
  )
}

/** The folded sidebar: open it, the four main places, search, and ⚙ (text size + theme). */
export function SideRail({ current, onOpen, onSearch }: { current: string; onOpen: () => void; onSearch: () => void }) {
  const on = (t: string) => (t === VACHS ? current === VACHS || !!vachNo(current) : current === t)
  const item = "press grid size-11 shrink-0 place-items-center rounded-xl transition-colors duration-150 short:size-10"
  const places = [[HOME, House, "હોમ"], [VACHS, location.pathname==="/yogi-gita"?CalendarDays:ScrollText, L().tab], [TODAY, CalendarDays, L().today], [SAVED, Bookmark, "સાચવેલાં"]] as const
  return (
    <nav className="flex min-h-0 flex-1 flex-col items-center gap-1 overflow-y-auto py-3 short:gap-0.5 short:py-1.5" aria-label="મેનુ · Menu">
      <button onClick={onOpen} className={cn(item, "text-muted-foreground hover:text-foreground")} aria-label="મેનુ ખોલો · Expand sidebar" data-tip="મેનુ ખોલો">
        <PanelLeftOpen className="size-[18px]" />
      </button>
      <div className="my-1 h-px w-8 shrink-0 bg-border short:my-0.5" />
      {places.map(([t, Icon, label]) => (
        <a key={t} href={location.pathname==="/yogi-gita" ? "/yogi-gita"+(t===HOME?"":String(t)===TOPICS?"#topics":t===SAVED?"#saved":"?deck=today") : t === HOME ? "#" : linkTo({ t })} aria-label={label} data-tip={label} aria-current={on(t) ? "page" : undefined}
          className={cn(item, on(t) ? "bg-saffron-soft text-saffron" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground")}>
          <Icon className={cn("size-5", on(t) && t === SAVED && "fill-current")} strokeWidth={on(t) ? 2.2 : 1.8} />
        </a>
      ))}
      <button onClick={onSearch} className={cn(item, "text-muted-foreground hover:bg-muted/60 hover:text-foreground")} aria-label="શોધો · Search" data-tip="શોધો">
        <Search className="size-5" />
      </button>
      <div className="mt-auto shrink-0 pt-1"><HeaderButtons /></div>
    </nav>
  )
}

export function SideLink({ t, current, label, count, icon, onClick }: {
  t: string; current: string; label: string; count?: number; icon?: React.ReactNode; onClick?: () => void
}) {
  return (
    <a
      href={location.pathname==="/yogi-gita" ? "/yogi-gita"+(t===HOME?"":String(t)===TOPICS?"#topics":t===SAVED?"#saved":"?deck=today") : t === HOME ? "#" : linkTo({ t })}
      onClick={onClick}
      className={cn(
        "press flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm",
        t === current ? "bg-saffron-soft font-medium text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
      )}
    >
      {icon}
      <span className="flex-1 truncate">{label}</span>
      {count !== undefined && (
        <motion.span key={count} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 0.6 }}
          transition={{ type: "spring", duration: 0.4, bounce: 0.5 }} className="shrink-0 text-xs tabular-nums">
          {count}
        </motion.span>
      )}
    </a>
  )
}

/** One settings button (text size + theme) — keeps phone headers free for the title. */
/** ⚙ = text size + theme, where there are cards to read. Pages without cards pass `themeOnly`: one tap flips the theme. */
export function HeaderButtons({ themeOnly, onImage }: { themeOnly?: boolean; onImage?: boolean }) {
  const dark = useDark()
  const size = useTextSize()
  // ponytail: while trying liquid glass, theme-only pages open the menu too (so the glass switch is everywhere).
  return (
    <Popover>
      <PopoverTrigger render={<Button variant="ghost" size="icon" glass={onImage ? "strong" : undefined} className="press size-11 rounded-full text-muted-foreground md:size-9" aria-label="સેટિંગ્સ · Settings" data-tip="અક્ષર · થીમ" />}>
        {themeOnly ? (dark ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />) : <Settings2 className="size-[18px]" />}
      </PopoverTrigger>
      <PopoverContent align="end" initialFocus={false} className="w-auto gap-3 p-3">
        {!themeOnly && <div>
          <p className="mb-1.5 px-0.5 text-xs text-muted-foreground">અક્ષરનું કદ{location.pathname!=="/yogi-gita" && " · Text size"}</p>
          <div className="flex items-center gap-2">
            <Button variant="outline" className="press h-11 w-14 gap-0.5" disabled={size === 0} onClick={() => setTextSize(size - 1)} aria-label="નાના અક્ષર · Smaller">
              <span className="text-sm">A</span><Minus className="size-3.5" />
            </Button>
            <div className="flex gap-1.5" aria-label={`${size + 1} / ${TEXT_SIZES.length}`}>
              {TEXT_SIZES.map((_, n) => (
                <span key={n} className={cn("size-1.5 rounded-full transition-colors duration-150", n <= size ? "bg-foreground" : "bg-muted-foreground/30")} />
              ))}
            </div>
            <Button variant="outline" className="press h-11 w-14 gap-0.5" disabled={size === TEXT_SIZES.length - 1} onClick={() => setTextSize(size + 1)} aria-label="મોટા અક્ષર · Larger">
              <span className="text-lg">A</span><Plus className="size-3.5" />
            </Button>
          </div>
        </div>}
        <div className={cn(!themeOnly && "border-t pt-3")}>
          <p className="mb-1.5 px-0.5 text-xs text-muted-foreground">થીમ{location.pathname!=="/yogi-gita" && " · Theme"}</p>
          <div className="grid grid-cols-2 gap-2">
            {[[false, "લાઇટ", Sun], [true, "ડાર્ક", Moon]].map(([d, label, Icon]) => (
              <Button key={String(d)} variant="outline" aria-pressed={dark === d} onClick={() => dark !== d && toggleTheme()}
                className={cn("press h-10 gap-1.5", dark === d && "border-saffron bg-saffron-soft")}>
                {/* @ts-expect-error tuple element is a component */}
                <Icon className="size-4" /> {label as string}
              </Button>
            ))}
          </div>
        </div>
        <ReminderSwitch />
        <GlassSwitch />
      </PopoverContent>
    </Popover>
  )
}

/** ⚙ → Liquid glass: try the WebGL glass everywhere (bars, buttons, sheets, menus). Remembered. */
function GlassSwitch() {
  const on = useGlass()
  return (
    <button role="switch" aria-checked={on} onClick={toggleGlass}
      className="press flex w-full items-center justify-between gap-3 border-t pt-3 pb-0.5 text-left text-sm">
      <span>લિક્વિડ ગ્લાસ{location.pathname!=="/yogi-gita" && " · Liquid glass"} <span className="block text-xs text-muted-foreground">પ્રયોગ{location.pathname!=="/yogi-gita" && " · Experimental"}</span></span>
      <span className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200", on ? "bg-saffron" : "bg-muted-foreground/30")}>
        <span className={cn("absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow transition-transform duration-200 ease-(--ease-out)", on && "translate-x-5")} />
      </span>
    </button>
  )
}

// ── Pickers: combobox on desktop, bottom sheet on phones ─────────────────────

/**
 * The one book switch (Home banner on phones, top of the sidebar on computers): the whole app follows it.
 * Switching opens that book's Home.
 */
export function BookSwitch({ onImage, className }: { onImage?: boolean; className?: string }) {
  const currentBook=useBook()
  const book = location.pathname==="/yogi-gita"?"yg":currentBook
  return (
    <div role="group" aria-label="ગ્રંથ · Book"
      className={cn("flex rounded-full p-0.5 text-sm", onImage ? "bg-black/45 text-white/85 backdrop-blur-md" : "bg-muted text-muted-foreground", className)}>
      {([["vach", "વચનામૃત"], ["sv", "સ્વામીની વાતો"],["yg","યોગી ગીતા"]] as const).map(([b, label]) => (
        <button key={b} aria-pressed={book === b}
          onPointerDown={()=>void load(b).catch(()=>{})} onClick={()=>void selectBook(b)}
          className={cn("press flex-1 rounded-full px-1.5 py-1.5 whitespace-nowrap transition-colors duration-150",
            book === b ? "bg-saffron font-medium text-white" : onImage ? "hover:text-white" : "hover:text-foreground")}>
          {label}
        </button>
      ))}
    </div>
  )
}
