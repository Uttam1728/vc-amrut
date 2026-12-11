// Daily 9 AM reminder: the switch in ⚙ and a one-time card on Home. Logic in lib/push.ts.
import { useState } from "react"
import { Bell, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { turnOff, turnOn, usePush } from "@/lib/push"

const TITLE = "રોજ સવારે ૯ વાગ્યે અમૃત બિંદુ"
const WHAT = "દરરોજ સવારે ૯ વાગ્યે આજનું પહેલું અમૃત બિંદુ સૂચના તરીકે આવશે · Daily reminder, 9 AM"

/** ⚙ → the reminder switch, or what to do when it can't be switched here. */
export function ReminderSwitch() {
  const state = usePush()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  if (state === "unsupported") return null
  const on = state === "on"
  const flip = async () => {
    setBusy(true); setNote(null)
    try { if (on) await turnOff(); else setNote(await turnOn()) } finally { setBusy(false) }
  }
  return (
    <div className="border-t pt-3 pb-0.5 text-sm">
      {state === "install" ? (
        <p className="leading-relaxed"><Bell className="mr-1 inline size-4 align-[-3px] text-saffron" />{TITLE}
          <span className="block text-xs text-muted-foreground">iPhone પર પહેલાં Share → “Add to Home Screen” કરો, પછી ત્યાંથી ખોલીને ચાલુ કરો</span></p>
      ) : state === "denied" ? (
        <p className="leading-relaxed"><Bell className="mr-1 inline size-4 align-[-3px] text-muted-foreground" />{TITLE}
          <span className="block text-xs text-muted-foreground">સૂચનાઓ બંધ છે — ફોનના Settings → Notifications માં આ એપને મંજૂરી આપો</span></p>
      ) : (
        <button role="switch" aria-checked={on} aria-label={`${TITLE} · Daily reminder`} disabled={busy || state === "checking"} onClick={flip}
          className="press flex w-full items-center justify-between gap-3 text-left disabled:opacity-60">
          <span><Bell className="mr-1 inline size-4 align-[-3px] text-saffron" />{TITLE}
            <span className="block text-xs text-muted-foreground">Daily reminder · 9 AM</span></span>
          <span className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200", on ? "bg-saffron" : "bg-muted-foreground/30")}>
            <span className={cn("absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow transition-transform duration-200 ease-(--ease-out)", on && "translate-x-5")} />
          </span>
        </button>
      )}
      {note && <p aria-live="polite" className="pt-1.5 text-xs text-saffron">{note}</p>}
    </div>
  )
}

/** Home: shown once, until it's turned on or closed. (iPhone in a Safari tab already gets the "add to Home Screen" card.) */
export function ReminderCard() {
  const state = usePush()
  const [closed, setClosed] = useState(() => !!localStorage.getItem("reminderCard"))
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  if (closed || state !== "off") return null
  const close = () => (localStorage.setItem("reminderCard", "1"), setClosed(true))
  const start = async () => {
    setBusy(true)
    const msg = await turnOn().finally(() => setBusy(false))
    if (msg) setNote(msg); else close()
  }
  return (
    <div className="mt-3 flex items-start gap-3 rounded-2xl border border-saffron/30 bg-saffron-soft p-3.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-saffron text-white"><Bell className="size-4" /></span>
      <div className="min-w-0 flex-1 text-sm leading-relaxed">
        <p className="font-semibold">{TITLE}</p>
        <p className="text-muted-foreground">{WHAT}</p>
        <Button onClick={start} disabled={busy} className="press mt-2 h-9 rounded-full bg-saffron px-4 text-white hover:bg-saffron/90">
          {busy ? "ચાલુ થાય છે…" : "ચાલુ કરો · Turn on"}
        </Button>
        {note && <p aria-live="polite" className="pt-1.5 text-xs text-saffron">{note}</p>}
      </div>
      <button onClick={close} aria-label="પછી · Not now" className="press -mt-1 -mr-1 grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground">
        <X className="size-4" />
      </button>
    </div>
  )
}
