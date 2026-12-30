// One layout for the books shown by a person (Swamini Vato, Yogi Gita, Brahmavidya): the same face size, place and fade,
// in the book chooser's rows and on Home's banner. Face positions are in the photo's own pixels.
import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"

const FACES = {
  sv: { src: "/img/gunatitanand.webp", alt: "અક્ષરબ્રહ્મ ગુણાતીતાનંદ સ્વામી", w: 800, x: 360, top: 72, head: 408, k: 1.26 }, // k: a turban makes the head taller
  yg: { src: "/yogi-cover.webp", alt: "યોગીજી મહારાજ", w: 600, x: 205, top: 312, head: 166, k: 0.93 },
  bv: { src: "/img/mahant-writing.webp", alt: "મહંત સ્વામી મહારાજ લખે છે", w: 768, x: 500, top: 30, head: 295, k: 1 },
} as const
export type Face = keyof typeof FACES
export const isFace = (b: string): b is Face => b in FACES
// In units of a band H tall: the face's middle from the right edge, the head's height and top, and how wide the photo shows.
const ROW = { H: 98, x: 60, head: 66, top: 6, box: 132 }
const BANNER = { H: 186, x: 75, head: 82, top: 8, box: 170 } // small enough that the letter he is writing shows

/** Fills its (relative) parent's height at the right edge. */
export function Portrait({ book, banner }: { book: Face; banner?: boolean }) {
  const f = FACES[book], b = banner ? { ...BANNER, box: book === "bv" ? 212 : BANNER.box } : ROW
  const z = (b.head * f.k) / f.head
  return (
    <span className={cn("portrait absolute inset-y-0 right-0 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_34%)]")} style={{ aspectRatio: `${b.box} / ${b.H}` }}>
      <img src={f.src} alt={banner ? f.alt : ""} className="absolute max-w-none"
        style={{ height: "auto", minHeight: 0, width: `${(f.w * z * 100) / b.box}%`, right: `${((b.x - (f.w - f.x) * z) * 100) / b.box}%`, top: `${((b.top - f.top * z) * 100) / b.H}%` }} />
    </span>
  )
}

/** Handwriting in the book's ink: the picture holds only the shape, the colour comes from the theme (.ink in reading.css). */
export function Ink({ vachno, size: [w, h], text }: { vachno: number; size: [number, number]; text: string }) {
  const src = `/brahmavidya/${vachno}.webp`
  const [lost, setLost] = useState("") // offline and not saved yet: a line says so, never an empty space
  useEffect(() => {
    let gone = false
    const look = () => {
      const img = new Image()
      img.onload = () => !gone && setLost("")
      img.onerror = () => !gone && setLost(src)
      img.src = src
    }
    look()
    addEventListener("online", look)
    return () => { gone = true; removeEventListener("online", look) }
  }, [src])
  if (lost === src) return <p className="ink-lost">હસ્તાક્ષર જોવા માટે એક વાર ઇન્ટરનેટ ચાલુ કરો.</p>
  return (
    <span className="ink-box">
      <span role="img" aria-label={`હસ્તાક્ષર: ${text}`} className="ink"
        style={{ "--w": w, "--h": h, maskImage: `url(${src})`, WebkitMaskImage: `url(${src})` } as React.CSSProperties} />
    </span>
  )
}
