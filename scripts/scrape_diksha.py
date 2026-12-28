"""Scrape Satsang Diksha (Gujarati meaning + the Sanskrit shlok in Gujarati script) from anirdesh.com/diksha
into data/diksha.json.

Shloks that share one Gujarati meaning ("(૪-૫)") become one card: {from, to, shlok: [one per number], text, topics}.
topics: our Gujarati names (data/diksha-topics.json: "names" = the site's subtopics, "placed" = by hand, for the
cards the site gives no subtopic). "groups" there is the order of the Topics tab, copied in web/src/lib/diksha.ts.
"""
import json, re, time, urllib.parse, urllib.request
from html import unescape
from pathlib import Path

BASE = "https://www.anirdesh.com/diksha/"
OUT = Path(__file__).resolve().parent.parent / "data" / "diksha.json"
TOPICS = json.loads((OUT.parent / "diksha-topics.json").read_text("utf-8"))
TOTAL = 315


def get(path):
    for attempt in range(3):
        try:
            time.sleep(0.4)
            r = urllib.request.Request(BASE + path, headers={"User-Agent": "Mozilla/5.0"})
            return urllib.request.urlopen(r, timeout=30).read().decode("utf-8")
        except OSError:
            if attempt == 2: raise
            time.sleep(3)


def text(html):
    html = re.sub(r"<sup.*?</sup>", "", html, flags=re.S)
    return re.sub(r"\s+", " ", unescape(re.sub(r"<[^>]+>", "", html))).strip()


# The site types some numbers with letters that look like digits: પ for ૫, ર for ૨.
D = "૦-૯પર"
num = lambda s: int(s.translate(str.maketrans("૦૧૨૩૪૫૬૭૮૯પર", "012345678952")))
shlok, meaning = {}, {}
for s in range(1, TOTAL + 1, 5):
    page = get(f"index.php?shlok={s}&increment=5")
    for block in re.split(r'<div class="shloks_wrap"', page)[1:]:
        n = int(re.search(r'shlok_wrap_(\d+)', block)[1])
        if n > TOTAL: continue  # the closing line after shlok 315
        # The mantras (19, 64-65, 73) have an intro line, the mantra itself and a footnote with its meaning.
        part = lambda a, b: block[block.index(f'id="{a}_html_{n}"'):block.index(f'id="{b}_html_{n}"')]
        lines = lambda h: "\n".join(text(x) for x in re.findall(r'<p class="\w+">(.*?)</p>', h, re.S))
        shlok[n] = lines(part("gujarati_sans", "sanskrit_trans"))
        meaning[n] = lines(part("gujarati", "gujarati_trans"))
missing = [n for n in range(1, TOTAL + 1) if not shlok.get(n) or not meaning.get(n)]
print(f"{len(shlok)} shloks, missing text: {missing}")

# Topics: follow every category / sub_cat / sub_cat_2 link the category pages offer.
key = lambda q: tuple(q.get(k, [""])[0] for k in ("category", "sub_cat", "sub_cat_2"))
todo = [(c, "", "") for c in ("Blessings", "Commands", "Mantra", "Spiritual Endeavor", "Understanding", "Upasana")]
members = {}
while todo:
    k = todo.pop(0)
    if k in members: continue
    members[k], s, total = [], 1, 1
    while s <= total:
        q = {"shlok": s, "increment": 10, **{n: v for n, v in zip(("category", "sub_cat", "sub_cat_2"), k) if v}}
        page = get("categories.php?" + urllib.parse.urlencode(q))
        total = int((re.search(r"Showing \d+-\d+ of (\d+)", page) or [0, 0])[1])
        members[k] += [int(x) for x in re.findall(r'id="shlok_wrap_(\d+)"', page)]
        todo += [key(urllib.parse.parse_qs(unescape(h))) for h in re.findall(r'href="categories\.php\?([^"]*sub_cat[^"]*)"', page)]
        s += 10
    if len(set(members[k])) != total: print(f"  <-- {k}: site says {total}, got {len(set(members[k]))}")

def topics(n, cats):
    own = [TOPICS["names"][k[1]] for k in cats if k[1]] + [t for t, ns in TOPICS["placed"].items() if n in ns]
    return list(dict.fromkeys(own or (["આશીર્વાદ"] if cats[0][0] == "Blessings" else [])))


cards, n = [], 1
while n <= TOTAL:
    m = re.search(rf"\(([{D}]+)(?:\s*[-–—]\s*([{D}]+))?\)", meaning[n])
    a, b = (num(m[1]), num(m[2] or m[1])) if m else (0, n)
    if a != n: print(f"  <-- shlok {n}: number in the meaning is {m and m[0]!r}")
    b = max(b, n)
    hit = {k for k, v in members.items() if set(v) & set(range(n, b + 1))}
    deep = lambda k: [x for x in k if x]
    cats = sorted(k for k in hit if not any(o != k and deep(o)[:len(deep(k))] == deep(k) for o in hit))
    words = re.sub(rf"\s*\([{D}]+(?:\s*[-–—]\s*[{D}]+)?\)", "", meaning[b])  # b's copy carries the footnote
    cards.append({"from": n, "to": b, "shlok": [shlok[i] for i in range(n, b + 1)],
                  "text": re.sub(r"(?m)^[૦-૯]+\. ", "", words), "topics": topics(n, cats)})
    n = b + 1
bare = [c["from"] for c in cards if not c["topics"]]
if bare: print(f"  <-- no topic: {bare}")
OUT.write_text(json.dumps(cards, ensure_ascii=False, indent=1))
print(f"{len(cards)} cards, {sum(c['to'] > c['from'] for c in cards)} with 2+ shloks, longest {max(c['to'] - c['from'] + 1 for c in cards)}")
for k in sorted(members): print(k, len(set(members[k])))
