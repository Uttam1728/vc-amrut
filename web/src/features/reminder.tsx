// Daily reminder (9:00 Vachanamrut / 9:05 Swamini Vato, Yogi Gita and Satsang Diksha): the switch in ⚙ and a one-time card on Home. Logic in lib/push.ts.
import { useState } from "react"
import { Bell, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { turnOff, turnOn, usePush } from "@/lib/push"
import type { Book as BookId } from "../library"
import { readBook } from "@/lib/store"

// per book: the switch turns on the reminder of the book you're in
const YG = () => location.pathname === "/yogi-gita"
const SV = () => readBook() === "sv"
const SD = () => readBook() === "sd"
const TITLE = () => YG() ? "રોજ સવારે ૯:૦૫ વાગ્યે યોગી ગીતા" : SD() ? "રોજ સવારે ૯:૦૫ વાગ્યે સત્સંગ દીક્ષા" : (SV() ? "રોજ સવારે ૯:૦૫ વાગ્યે સ્વામીની વાત" : "રોજ સવારે ૯ વાગ્યે અમૃત બિંદુ")
const WHAT = () => YG() ? "આજની પ્રેરણાનું પહેલું કાર્ડ સૂચના તરીકે આવશે." : SD() ? "દરરોજ સવારે ૯:૦૫ વાગ્યે આજનો પહેલો શ્લોક સૂચના તરીકે આવશે · Daily reminder, 9:05 AM" : (SV() ? "દરરોજ સવારે ૯:૦૫ વાગ્યે આજની પહેલી વાત સૂચના તરીકે આવશે · Daily reminder, 9:05 AM"
  : "દરરોજ સવારે ૯ વાગ્યે આજનું પહેલું અમૃત બિંદુ સૂચના તરીકે આવશે · Daily reminder, 9 AM")
const CARD_KEY = () => YG() ? "reminderCard-yg" : (SD() ? "reminderCard-sd" : SV() ? "reminderCard-sv" : "reminderCard") // the Home card is offered once per book

/** ⚙ → the daily reminder: one switch per book (independent choices), or what to do when it can't be switched here. */
export function ReminderSwitch() {
  const state = usePush()
  const [note, setNote] = useState<string | null>(null)
  if (state === "unsupported") return null
  const heading = "રોજ સવારે રિમાઇન્ડર"
  return (
    <div className="border-t pt-3 pb-0.5 text-sm">
      {state === "install" ? (
        <p className="leading-relaxed"><Bell className="mr-1 inline size-4 align-[-3px] text-saffron" />{heading}
          <span className="block text-xs text-muted-foreground">iPhone પર પહેલાં Share → “Add to Home Screen” કરો, પછી ત્યાંથી ખોલીને ચાલુ કરો</span></p>
      ) : state === "denied" ? (
        <p className="leading-relaxed"><Bell className="mr-1 inline size-4 align-[-3px] text-muted-foreground" />{heading}
          <span className="block text-xs text-muted-foreground">સૂચનાઓ બંધ છે — ફોનના Settings → Notifications માં આ એપને મંજૂરી આપો</span></p>
      ) : (<>
        <p><Bell className="mr-1 inline size-4 align-[-3px] text-saffron" />{heading} {!YG() && <span className="text-xs text-muted-foreground">· Daily reminder</span>}</p>
        <BookReminder book="vach" label="વચનામૃત" time="૯:૦૦" onNote={setNote} />
        <BookReminder book="yg" label="યોગી ગીતા" time="૯:૦૫" onNote={setNote} />
        <BookReminder book="sv" label="સ્વામીની વાતો" time="૯:૦૫" onNote={setNote} />
        <BookReminder book="sd" label="સત્સંગ દીક્ષા" time="૯:૦૫" onNote={setNote} />
      </>)}
      {note && <p aria-live="polite" className="pt-1.5 text-xs text-saffron">{note}</p>}
    </div>
  )
}

function BookReminder({ book, label, time, onNote }: { book: BookId; label: string; time: string; onNote: (n: string | null) => void }) {
  const state = usePush(book)
  const [busy, setBusy] = useState(false)
  const on = state === "on"
  const flip = async () => {
    setBusy(true); onNote(null)
    try { if (on) await turnOff(book); else onNote(await turnOn(book)) } finally { setBusy(false) }
  }
  return (
    <button role="switch" aria-checked={on} aria-label={`${label} ${time} · Daily reminder`} disabled={busy || state === "checking"} onClick={flip}
      className="press mt-2 flex w-full items-center justify-between gap-3 pl-5 text-left disabled:opacity-60">
      <span>{label} <span className="text-muted-foreground tabular-nums">· {time}</span></span>
      <span className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200", on ? "bg-saffron" : "bg-muted-foreground/30")}>
        <span className={cn("absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow transition-transform duration-200 ease-(--ease-out)", on && "translate-x-5")} />
      </span>
    </button>
  )
}

/** Home: shown once, until it's turned on or closed. (iPhone in a Safari tab already gets the "add to Home Screen" card.) */
export function ReminderCard() {
  const state = usePush()
  const cardKey = CARD_KEY()
  const [closed, setClosed] = useState(() => !!localStorage.getItem(cardKey))
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  if (closed || state !== "off" || (!YG() && readBook() === "bv")) return null // ponytail: no Brahmavidya reminder yet; it needs a column in push_subs and the sender
  const close = () => (localStorage.setItem(cardKey, "1"), setClosed(true))
  const start = async () => {
    setBusy(true)
    const msg = await turnOn().finally(() => setBusy(false))
    if (msg) setNote(msg); else close()
  }
  return (
    <div className="mt-3 flex items-start gap-3 rounded-2xl border border-saffron/30 bg-saffron-soft p-3.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-saffron text-white"><Bell className="size-4" /></span>
      <div className="min-w-0 flex-1 text-sm leading-relaxed">
        <p className="font-semibold">{TITLE()}</p>
        <p className="text-muted-foreground">{WHAT()}</p>
        <Button onClick={start} disabled={busy} className="press mt-2 h-9 rounded-full bg-saffron px-4 text-white hover:bg-saffron/90">
          {busy ? "ચાલુ થાય છે…" : YG() ? "ચાલુ કરો" : "ચાલુ કરો · Turn on"}
        </Button>
        {note && <p aria-live="polite" className="pt-1.5 text-xs text-saffron">{note}</p>}
      </div>
      <button onClick={close} aria-label={YG() ? "પછી" : "પછી · Not now"} className="press -mt-1 -mr-1 grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground">
        <X className="size-4" />
      </button>
    </div>
  )
}
