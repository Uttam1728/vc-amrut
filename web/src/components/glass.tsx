// Switches between our CSS glass and the WebGL liquid glass (⚙ → Liquid glass).
import { cloneElement, createContext, useContext, type ReactElement, type ReactNode } from "react"
import { GlassButton, type GlassButtonProps } from "@/components/liquid-glass/glass-button"
import { GlassLayer, type GlassOptics } from "@/components/liquid-glass/glass-layer"
import { useDark, useGlass } from "@/lib/store"

/**
 * Plain buttons in here: moving content (swipe cards) and inside glass panels (sheets, menus) — a glass button
 * only sees the page, not the pane it sits on, so glass-on-glass shows the page through the panel.
 */
export const NoGlass = createContext(false)

// Every glass surface is its own WebGL canvas re-picturing the page while you scroll. Measured on Home,
// 4× slower CPU: 25 surfaces → 36 fps with 167 ms freezes (off: 60 fps). So tiles and ordinary buttons are
// off by default; only the floating pieces (bars, lens, panels, a few floating buttons) are glass.
export const EVERYWHERE = false

// A pinch of saffron, not a saffron wash: the tint is nearly neutral with a breath of warmth, and the saffron
// lives in the light — a faint saffron rim line plus the kit's warm caustic, like glass with a lamp near it.
// Chosen per theme here, not through the kit's `dark` override (the kit's top-level `tintColor` wins over it).
const SAFFRON = {
  light: { tintColor: "#fffbf6", rim: "#d45e00" }, // white with a breath of warmth · --saffron (light)
  dark: { tintColor: "#1b1714", rim: "#f59740" }, //  near-black, faintly warm · --saffron (dark)
}

// The lamp: rim light, fresnel glow, top reflection and the warm caustic, all on (the card optics had them off).
const LAMP: GlassOptics = { light: 1, rim: 1.25, fresnel: 1.2, reflection: 1, caustic: 1.8, cursorLight: true }
// Magnifying glass: a rounded bezel that bends light in from the rim and zooms what's behind, with a shine on the rim.
const LENS: GlassOptics = { ...LAMP, bendMode: "bezel", bendDepth: 0.55, refraction: 1.6, zoom: 1.12, dispersion: 0.25, rimShine: 0.7 }

/** Our glass for the current theme: `tint` = how much of the tint covers what's behind, `rim` the saffron line. */
function useSaffron(tint: { light: number; dark: number }, rim: number, extra?: GlassOptics) {
  const dark = useDark()
  const edition = document.documentElement.dataset.edition
  const c = edition === "yg"
    ? dark ? {tintColor:"#0f1d26",rim:"#82d2f8"} : {tintColor:"#f3fafd",rim:"#006a9c"}
    : edition === "sv"
    ? dark ? {tintColor:"#1d1711",rim:"#ecc98a"} : {tintColor:"#fffcf4",rim:"#80561a"}
    : edition === "sd"
    ? dark ? {tintColor:"#1d1613",rim:"#edb79f"} : {tintColor:"#fffaf5",rim:"#7d3520"}
    : edition === "bv"
    ? dark ? {tintColor:"#141d1d",rim:"#97d8d3"} : {tintColor:"#f8fdfc",rim:"#13615f"}
    : dark ? SAFFRON.dark : SAFFRON.light
  const t = dark ? tint.dark : tint.light
  // On a light page the lamp's inner shading and bevel read as grey grime: keep the warm light, drop the shade.
  const shade: GlassOptics = dark ? {} : { inner: 0.15, bevel: 0.5, fresnel: 0.5, reflection: 0.35 }
  const optics: GlassOptics = { ...extra, ...shade, tintColor: c.tintColor, borderColor: c.rim, borderAlpha: rim, dark: { tintColor: c.tintColor, tint: t, borderColor: c.rim, borderAlpha: rim } }
  return { tint: t, optics }
}

// Panels take GlassCard's frosted optics (glass-card.tsx CARD_OPTICS), not a button's lens:
// a button's deep bend and magnify warp a whole tall sheet. Bend stays in a thin band at the rim.
const FROST: GlassOptics = {
  bendMode: "radial", borderWidth: 0.95, outlineAlpha: 0, frostMix: 1, frostEdge: 1, saturation: 1.5, refraction: 1,
  bendDepth: 0.7, bendCurve: 12, dispersion: 0, magnify: 0, light: 0, cursorLight: false, shadow: 0,
}

/** A floating button/pill: wrapped in a real glass button when liquid glass is on, untouched otherwise. */
export function Glassy({ children, ...p }: Omit<GlassButtonProps, "asChild" | "children"> & { children: ReactElement }) {
  const glass = useGlass(), noGlass = useContext(NoGlass) // hooks always run, in the same order
  const on = glass && !noGlass
  const { tint } = useSaffron({ light: 0.8, dark: 0.45 }, 0)
  return on ? <GlassButton asChild tint={tint} {...p}>{children}</GlassButton> : children
}

/** Spread on a floating panel (sheet, menu, popover); put <GlassPanelLayer /> as its first child. */
export const useGlassHost = () => (useGlass() ? { "data-glass-host": "" } : {})

/**
 * Frosted glass behind a panel's content — readable, no swelling under the finger. `clear` for thin bars (less tint, less frost).
 * `frosted` for small menus (⚙ settings popover): see-through frost like the CSS `.glass` (62% / 70% cover, heavy blur),
 * not the solid fill of tall reading sheets, which turned the menu solid black in dark mode.
 */
export function GlassPanelLayer({ clear, field, frosted }: { clear?: boolean; field?: boolean; frosted?: boolean }) {
  // Bars (tab bar): magnifying lens glass, lamp-lit, mostly clear. Fields (search): lamp-lit but no lens —
  // the lens bent the field's own 🔍 icon at its rim into a ghost copy.
  // mirror 0 on fields: the rim mirrored the hero photo's dark bottom above it as a black band; the saffron rim lights it instead.
  const bar = useSaffron({ light: 0.3, dark: 0.25 }, field ? 0.3 : 0.14, field ? { ...FROST, ...LAMP, mirror: 0, refraction: 0.4 } : LENS)
  // Sheets are read from: at 82% the page showed through as muddy smudges. Nearly solid frost; the lamp lights its rim.
  // 95% still showed the page's card behind as a faint box inside the sheet: opaque inside, glass only in the lit rim.
  const SHEET: GlassOptics = { ...FROST, light: 0, rim: 0, fresnel: 0, reflection: 0, caustic: 0, inner: 0, bevel: 0, refraction: 0, mirror: 0 }
  const panel = useSaffron({ light: 1, dark: 1 },0.14, // Sheets: no lamp, no bend, no mirror — on a tall sheet the rim light ran its full height as glowing white tubes.
    SHEET)
  const menu = useSaffron({ light: 0.7, dark: 0.62 }, 0.14, SHEET)
  if (!useGlass()) return null
  return clear
    ? <GlassLayer tint={bar.tint} swell={false} pull={false} optics={bar.optics} />
    : frosted
      ? <GlassLayer tint={menu.tint} blur={22} swell={false} pull={false} optics={menu.optics} />
      : <GlassLayer tint={panel.tint} blur={16} swell={false} pull={false} optics={panel.optics} />
}

/** A tile (link/button box that stays put): frosted glass that swells under the finger. Wraps its single child. */
export function GlassTile({ children }: { children: ReactElement<{ children?: ReactNode }> }) {
  const glass = useGlass(), noGlass = useContext(NoGlass)
  const on = EVERYWHERE && glass && !noGlass
  const g = useSaffron({ light: 0.8, dark: 0.7 }, 0.15, FROST)
  if (!on) return children
  return cloneElement(children, { "data-glass-host": "", "data-glass-tile": "" } as object,
    <><GlassLayer tint={g.tint} blur={8} pull={false} optics={g.optics} />{children.props.children}</>)
}

/**
 * Put as the first child of a glass button host. Quiet (ghost) icon buttons: a thin pane with no drop shadow,
 * or they read as dark blocks on dark cards / grey grime on light ones. Strong: over a photo, a solid pane so the icon reads.
 * Pull off: a slightly sliding tap dragged header buttons off-screen; buttons stay put, the swell on press stays.
 */
export function GlassButtonLayer({ tinted, quiet, strong }: { tinted?: boolean; quiet?: boolean; strong?: boolean }) {
  const g = useSaffron(
    strong ? { light: 0.45, dark: 0.4 } : quiet ? { light: 0.7, dark: 0.08 } : { light: 0.8, dark: 0.35 },
    strong ? 0.2 : 0.12,
    { ...LENS, shadow: quiet ? 0 : 0.35 },
  )
  if (!useGlass()) return null
  return <GlassLayer material={tinted ? "tinted" : "clear"} tint={g.tint} optics={g.optics} pull={false} />
}
