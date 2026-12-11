// Vachanamrut names: "ગ. મ. ૬૫" → "ગઢડા મધ્ય ૬૫" — the short codes the source uses, spelled out for students.
// No imports: the app and the reminder sender (push-worker/) both use it.
export const PLACES: Record<string, string> = {
  "ગ. પ્ર.": "ગઢડા પ્રથમ", "ગ. મ.": "ગઢડા મધ્ય", "ગ. અં.": "ગઢડા અંત્ય", "લો.": "લોયા", "વર.": "વરતાલ",
  "સા.": "સારંગપુર", "કા.": "કારિયાણી", "પં.": "પંચાળા", "અમ.": "અમદાવાદ",
}
export const vachName = (v: string) => {
  const m = v.match(/^(.*?)\s*([૦-૯0-9]+)$/)
  return m && PLACES[m[1]] ? `${PLACES[m[1]]} ${m[2]}` : v
}
