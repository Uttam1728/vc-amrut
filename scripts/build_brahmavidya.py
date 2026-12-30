"""Brahmavidya for the app: ~/Downloads/Brahmavidya Path/{brahmavidya.json,handwriting/} → data/brahmavidya.json + web/public/brahmavidya/<number>.webp.
The handwriting becomes a see-through picture (only its shape), so the app can ink it in any colour. Needs Pillow, OpenCV and cwebp.
Thin-pen lessons are thickened to the pen of 21 Dec 2025 (the user's "perfect stroke", 2026-12-30); thicker ones stay as written."""
import json, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import cv2, numpy as np
cv2.setNumThreads(1)
from PIL import Image, ImageOps
SRC = Path.home() / "Downloads/Brahmavidya Path"; ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "web/public/brahmavidya"; OUT.mkdir(parents=True, exist_ok=True)
def shown(a):  # the scale a lesson is drawn at on a phone card (.ink in reading.css)
    return min(328 / a.shape[1], .5, 230 / a.shape[0])
def pen(a):  # average stroke width on the phone, in px: twice the inked area over its outline
    b = np.pad(a > 102, 1); edge = (b[1:] != b[:-1]).sum() + (b[:, 1:] != b[:, :-1]).sum()
    return 2 * b.sum() / (edge * np.pi / 4) * shown(a)
def bolder(a, k):  # grow every stroke by k/4 px a side, at 4x so the edges stay smooth
    m = k // 4 + 1; a = np.pad(a, m); h, w = a.shape
    big = cv2.resize(a, (w * 4, h * 4), interpolation=cv2.INTER_CUBIC)
    big = cv2.dilate(big, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * k + 1, 2 * k + 1)))
    return cv2.resize(big, (w, h), interpolation=cv2.INTER_AREA)
def grey(ink): return np.asarray(ImageOps.invert(Image.open(SRC / "handwriting" / ink).convert("L")))
def even(a):
    if pen(a) >= PEN * .97: return a, 0
    a = np.clip(a * (255 / max(np.percentile(a[a > 102], 90), 1)), 0, 255).astype(np.uint8)  # some years' ink is a little grey
    lo, hi = 1, 16
    while lo < hi:
        k = (lo + hi) // 2
        if pen(bolder(a, k)) >= PEN * .97: hi = k
        else: lo = k + 1
    return bolder(a, lo), lo
def small(a):  # what the app downloads: 80 % size and 4 greys, half the bytes for the same look (user, 2026-12-30)
    a = np.asarray(Image.fromarray(a).resize((round(a.shape[1] * .8), round(a.shape[0] * .8)), Image.LANCZOS))
    return Image.fromarray((np.round(a / 85) * 85).astype(np.uint8))
def one(r):
    y, n = int(r["year"][:4]), r["lesson"]
    a, k = even(grey(r["ink"])); g = small(a)
    im = Image.new("RGBA", g.size, (0, 0, 0, 0)); im.putalpha(g)
    with tempfile.NamedTemporaryFile(suffix=".png") as t:
        im.save(t.name)
        subprocess.run(["cwebp", "-quiet", "-lossless", "-z", "9", t.name, "-o", str(OUT / f"{40000 + (y - 2016) * 100 + n}.webp")], check=True)
    return {"y": y, "n": n, "text": r["text"] + (f"\n– {r['by']}" if r["by"] else ""), "w": a.shape[1], "h": a.shape[0]}, k, pen(a)
rows = json.load(open(SRC / "brahmavidya.json"))
PEN = pen(grey(next(r["ink"] for r in rows if r["year"].startswith("2025") and r["lesson"] == 6)))
with ThreadPoolExecutor(4) as ex: out, grown, pens = zip(*ex.map(one, rows))
(ROOT / "data/brahmavidya.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
print(len(out), "messages,", round(sum(p.stat().st_size for p in OUT.glob("*.webp")) / 1e6, 2), "MB handwriting,", round((ROOT / "data/brahmavidya.json").stat().st_size / 1024), "KB text")
print(f"pen {PEN:.2f}px; {sum(k > 0 for k in grown)} thickened (most {max(grown) / 4}px a side); now {min(pens):.2f}-{max(pens):.2f}px")
