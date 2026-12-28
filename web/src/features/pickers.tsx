import { useEffect, useRef, useState } from "react"
import { ChevronDown, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList, ComboboxTrigger } from "@/components/ui/combobox"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { matches } from "@/lib/translit"
import { useDesktop, TODAY, L } from "@/lib/data"

type PickerProps = { label: string; items: string[]; value: string; onChange: (v: string) => void; count: (v: string) => number | null }

export function Picker(props: PickerProps) {
  return useDesktop() ? <ComboPicker {...props} /> : <SheetPicker {...props} />
}

function ItemLabel({ item }: { item: string }) {
  return (
    <span className="flex min-w-0 flex-1 flex-col">
      {/* English search still works (matching uses the transliteration) — it just isn't printed under every row */}
      <span className="text-base leading-snug">{item}</span>
    </span>
  )
}

function ComboPicker({ label, items, value, onChange, count }: PickerProps) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <Combobox items={items} value={value} onValueChange={(v) => v && onChange(v)} filter={(item: string, q: string) => matches(item, q)}>
        <ComboboxTrigger aria-label={label} render={<Button variant="outline" className="press h-9 w-full min-w-0 justify-between px-3 font-normal" />}>
          <span className="truncate">{value}</span>
        </ComboboxTrigger>
        <ComboboxContent>
          <ComboboxInput showTrigger={false} placeholder="શોધો — ગુજરાતી કે English…" />
          <ComboboxEmpty>કંઈ મળ્યું નહીં</ComboboxEmpty>
          <ComboboxList>
            {(item: string) => (
              <ComboboxItem key={item} value={item} className="py-1.5">
                <ItemLabel item={item} />
                <span className="text-xs text-muted-foreground tabular-nums">{count(item)}</span>
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </div>
  )
}

export function SheetPicker({ label, items, value, onChange, count, asTitle }: PickerProps & { asTitle?: boolean }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState("")
  const selected = useRef<HTMLButtonElement>(null)
  const list = items.filter((i) => matches(i, q))

  useEffect(() => {
    if (open) requestAnimationFrame(() => selected.current?.scrollIntoView({ block: "center" }))
  }, [open])

  return (
    <div className="min-w-0 flex-1">
      <Drawer open={open} onOpenChange={(o) => (setOpen(o), o || setQ(""))} showSwipeHandle>
        {asTitle ? (
          <DrawerTrigger aria-label={label} className="glass press flex min-h-11 max-w-full py-1 min-w-0 items-center gap-1.5 rounded-2xl pr-3 pl-4 text-left outline-none">
            {value.startsWith("શ્લોક ") ? (
              // A shlok range must stay readable: on narrow screens it takes a second line instead of being cut.
              <span className="text-[0.9375rem] leading-tight font-semibold tracking-tight">શ્લોક <span className="whitespace-nowrap">{value.slice(6)}</span></span>
            ) : <span className="truncate text-[0.9375rem] font-semibold tracking-tight">{value === TODAY ? L().today : value.split(" · ")[0]}</span>}
            <ChevronDown className="size-4 shrink-0 text-saffron" />
          </DrawerTrigger>
        ) : (
          <DrawerTrigger aria-label={label} render={<Button variant="outline" className="press h-11 w-full min-w-0 justify-start gap-2 rounded-2xl glass pr-3 pl-4 font-normal pointer-coarse:focus-visible:border-border pointer-coarse:focus-visible:ring-0" />}>
            <span className="shrink-0 text-xs text-muted-foreground">{label}</span>
            <span className="min-w-0 flex-1 truncate text-left">{value}</span>
            <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
          </DrawerTrigger>
        )}
        <DrawerContent initialFocus={false} finalFocus={false} className="h-[85dvh] pb-[env(safe-area-inset-bottom,0px)]">
          <DrawerHeader className="items-start px-4 text-left">
            <DrawerTitle>{label}</DrawerTitle>
          </DrawerHeader>
          <div className="px-4 pt-3 pb-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="શોધો — ગુજરાતી કે English…" className="h-11 pl-9 text-base" enterKeyHint="search" />
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4">
            {list.map((item) => (
              <button
                key={item}
                ref={item === value ? selected : undefined}
                onClick={() => (onChange(item), setOpen(false), setQ(""))}
                aria-current={item === value || undefined}
                className={cn("press flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left", item === value && "bg-saffron-soft font-medium text-saffron")}
              >
                <ItemLabel item={item} />
                <span className="text-xs text-muted-foreground tabular-nums">{count(item)}</span>
              </button>
            ))}
            {list.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">કંઈ મળ્યું નહીં</p>}
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  )
}

// ── Topic view ───────────────────────────────────────────────────────────────
