"""Scrape Swamini Vato (Gujarati only) from anirdesh.com/vato into data/vato.json.

Each vat: {p: prakaran, no: number in prakaran, text, cats: [categories]}.
Full text comes from the prakaran pages; categories only tag part of the book (none in prakaran 7),
and a vat can have two. Footnotes (word meanings) and their <sup> markers are dropped.
"""
import json, re, time, urllib.parse, urllib.request
from html import unescape
from pathlib import Path

BASE = "https://www.anirdesh.com/vato/"
OUT = Path(__file__).resolve().parent.parent / "data" / "vato.json"
PAGE = 25  # the site rejects anything bigger


def req(path, form=None):
    data = urllib.parse.urlencode(form).encode() if form else None
    r = urllib.request.Request(BASE + path, data=data, headers={"User-Agent": "Mozilla/5.0"})
    for attempt in range(3):
        try:
            time.sleep(0.4)  # be polite
            return urllib.request.urlopen(r, timeout=60).read().decode("utf-8")
        except Exception:
            if attempt == 2:
                raise
            time.sleep(3)


def pages(path, form):
    rows, beg = [], 1
    while True:
        page = json.loads(req(path, {**form, "beg": beg, "increment": PAGE, "sortby": "no"}))
        if not isinstance(page, list) or not page:
            return rows
        rows += page
        if len(page) < PAGE:
            return rows
        beg += PAGE


def clean(html):
    html = re.sub(r"<sup>.*?</sup>", "", html, flags=re.S)  # footnote markers
    text = unescape(re.sub(r"<[^>]+>", "", html))
    return re.sub(r"\s+", " ", text.replace("‎", "")).strip()


# The site's own script holds each prakaran's size.
js = req("scripts.js")
count = json.loads(re.search(r"const count = (\[[^\]]+\])", js).group(1))

vato = {}
for p in range(1, 8):
    for r in pages("get-vato.php", {"prakaran": p}):
        vato[(p, r["no"])] = {"p": p, "no": r["no"], "text": clean(r["text_gu"]), "cats": []}
    got = sum(1 for k in vato if k[0] == p)
    print(f"prakaran {p}: {got} vato" + ("" if got == count[p] else f"  <-- expected {count[p]}"), flush=True)

categories, stray = [], []
for c in json.loads(req("get-categories.php", {"lang": "gu", "prakaran": 1})):
    name = c["category_gu"]
    rows = pages("get-cat-vato.php", {"category": name})
    categories.append({"name": name, "chapter": rows[0]["chapter"] if rows else None, "count": len(rows)})
    for r in rows:
        v = vato.get((r["prakaran"], r["no"]))
        if v:
            v["cats"].append(name)
        else:
            stray.append((name, r["prakaran"], r["no"]))
    print(f"{name}: {len(rows)}", flush=True)

out = sorted(vato.values(), key=lambda v: (v["p"], v["no"]))
OUT.write_text(json.dumps({"categories": categories, "vato": out}, ensure_ascii=False, indent=1))
print(f"{len(out)} vato, {len(categories)} categories, {sum(1 for v in out if v['cats'])} tagged, "
      f"{sum(1 for v in out if len(v['cats']) > 1)} with 2+ categories, {sum(1 for v in out if not v['text'])} empty")
if stray:
    print(f"category rows outside prakaran 1-7: {stray}")
