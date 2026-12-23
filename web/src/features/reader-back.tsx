import { ChevronLeft } from "lucide-react"
import { HOME, VACHS } from "@/lib/data"
import { nav } from "@/lib/store"
export function ReaderBack({ index = false }: { index?: boolean }) {
  return (
    <button
      type="button"
      aria-label="પાછા જાઓ"
      onClick={() => {
        if (location.pathname === "/yogi-gita") {
          if (history.state?.fromReaderList) history.back()
          else location.replace("/yogi-gita#topics")
        } else if (history.state?.cardOrigin) history.back()
        else nav({ t: index ? VACHS : HOME }, true)
      }}
      className="press -ml-3 grid size-11 shrink-0 place-items-center rounded-full hover:bg-muted md:hidden"
    >
      <ChevronLeft className="size-5" />
    </button>
  )
}
