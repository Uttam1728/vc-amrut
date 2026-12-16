"""Add Swamini Vato part 2 (prakarans 8–15, published as Aksharamrutam) from anirdesh.com/aksharamrutam
to data/vato.json, Gujarati only.

Every vat on the site belongs to at least one of the 33 "અમૃત કળશ" (Aksharamrutam is a selection: 1,044 kalash
entries, 957 distinct vato — some sit in two or three kalash), so the kalash pages give both the text and the topics. A kalash named exactly like a part-1 category (માન, સેવા, પ્રકીર્ણ)
joins that topic; every other kalash is its own topic. Footnotes are dropped; verse lines are kept, joined into
the text. Part 2 has no audio. Safe to re-run: prakarans 8+ are replaced, prakarans 1–7 are left alone.
"""
import json, re, time, urllib.request
from html import unescape
from pathlib import Path

SITE = "https://www.anirdesh.com/aksharamrutam/index.php?format=gu"
OUT = Path(__file__).resolve().parent.parent / "data" / "vato.json"
GU = "૦૧૨૩૪૫૬૭૮૯"
num = lambda s: int("".join(str(GU.index(c)) if c in GU else c for c in s))


def get(url):
    r = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    for attempt in range(3):
        try:
            time.sleep(0.4)  # be polite
            return urllib.request.urlopen(r, timeout=60).read().decode("utf-8")
        except Exception:
            if attempt == 2:
                raise
            time.sleep(3)


def cards(page):
    """[(prakaran, vat, text)] for every vat card on a page."""
    out = []
    for body, info in re.findall(r"<div class='vat_card'>(.*?)<p class='vatinfo_gu'>(.*?)</p>", page, re.S):
        p, no = (num(x) for x in re.search(r"પ્રકરણ/વાત:\s*([૦-૯]+)\s*/\s*([૦-૯]+)", info).groups())  # not the kalash number
        paras = [t for cls, t in re.findall(r'<p class="([^"]+)"[^>]*>(.*?)</p>', body, re.S) if "fn" not in cls]  # skip footnotes
        out.append((p, no, clean(" ".join(paras))))
    return out


def clean(html):
    html = re.sub(r"<sup>.*?</sup>", "", html, flags=re.S)  # footnote markers
    html = re.sub(r"\s*<b>\(\s*[૦-૯0-9]+\s*\)</b>\s*$", "", html.strip())  # "(૧)": its place in the kalash
    text = unescape(re.sub(r"<[^>]+>", "", html))
    return re.sub(r"\s+", " ", text.replace("‎", "")).strip()


index = get(f"{SITE}&by=kalash&kalash=1&start=1&increment=10")
kalash = {int(k): (unescape(n).strip(), num(c)) for k, n, c in
          re.findall(r'id="cat_(\d+)"[^>]*>[૦-૯]+\.\s*(.*?)\s*\(([૦-૯]+)\)</a>', index)}
assert len(kalash) == 33, len(kalash)

vato = {}
# every kalash, page by page: text + its kalash
for k, (name, count) in sorted(kalash.items()):
    got = 0
    for start in range(1, count + 1, 10):
        for p, no, text in cards(get(f"{SITE}&by=kalash&kalash={k}&start={start}&increment=10")):
            v = vato.setdefault((p, no), {"p": p, "no": no, "text": text, "cats": []})
            if name not in v["cats"]:
                v["cats"].append(name)
            got += 1
    print(f"{k:2} {name}: {got}" + ("" if got == count else f"  <-- expected {count}"), flush=True)

db = json.loads(OUT.read_text())
part1 = {c["name"] for c in db["categories"] if not c.get("part2")}
db["vato"] = [v for v in db["vato"] if v["p"] < 8] + sorted(vato.values(), key=lambda v: (v["p"], v["no"]))
db["categories"] = [c for c in db["categories"] if not c.get("part2")] + [
    {"name": n, "kalash": k, "count": c, "part2": True} for k, (n, c) in sorted(kalash.items())]
OUT.write_text(json.dumps(db, ensure_ascii=False, indent=1))

new = sorted(vato.values(), key=lambda v: (v["p"], v["no"]))
per = {}
for v in new: per[v["p"]] = per.get(v["p"], 0) + 1
print("distinct vato", len(new), "· kalash entries", sum(len(v["cats"]) for v in new), "· per prakaran", per)
print("in 2+ kalash:", sum(1 for v in new if len(v["cats"]) > 1),
      "· empty text:", sum(1 for v in new if not v["text"]))
print("merged with a part-1 topic (exact name):", sorted(n for n, _ in kalash.values() if n in part1))
