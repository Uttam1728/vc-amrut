# વચનામૃત અમૃત બિંદુ · Vachanamrut Amrut Bindu

Quotes from the Vachanamrut, by topic, as swipeable cards — for students.
Live: **https://vachanamrut-amrutbindu.pages.dev**

- 65 topics · 862 subtopics · 1,635 amrut bindu, each linked to its Vachanamrut
- Browse by topic or by Vachanamrut (all 273, by section); swipe cards on phone, list + sidebar on desktop
- Search in Gujarati or English · today's 5 amrut bindu · save ♥ cards and Vachanamruts · your own lists
- Share as a picture card · PDF of any list · light/dark and text size
- Works offline and installs to the home screen
- Daily reminder: today's first amrut bindu as a notification at 9:00 AM (Android, computers, iPhone Home Screen app)

## Layout

```
web/              the app (Vite + React + Tailwind) — deployed to Cloudflare Pages
  public/         subtopics.json + vach.json (the data the app loads), images, service worker
  functions/      /api/feedback and /api/push (reminder on/off) → Cloudflare D1
push-worker/      sends the daily 9 AM reminder (Cloudflare Worker with a cron trigger)
data/             scraped data: topics.json, subtopics.json
scripts/          scrape.py (quotes), vach_titles.py (titles), fetch_*images.py (image candidates)
parked/feelings/  "how are you feeling?" mapping — paused, not used by the app
```

## Run

```bash
cd web
npm install
npm run dev          # http://localhost:5173
npm run dev:https    # https on your Wi-Fi (needed to test copy/share on a phone)
npm run build        # → web/dist
```

## Deploy (Cloudflare Pages)

```bash
cd web && npm run deploy   # build → offline test in real Chrome → deploy (stops if the test fails)
```

`npm run test:offline` runs the offline test alone (after `npm run build`). It loads the app once, cuts the
network, and checks every tab, a shared link, and an update all work with no signal. Needs Google Chrome
(set `CHROME_PATH` if it isn't in /Applications).

## Daily reminder (push notifications)

- **App:** the switch in ⚙ and a one-time card on Home (`web/src/features/reminder.tsx`, `web/src/lib/push.ts`).
  `web/functions/api/push.ts` saves / removes the browser's subscription in D1 (table `push_subs` in `schema.sql`).
- **Sender:** `push-worker/` runs every day at 03:30 UTC (9:00 AM India), picks today's first quote with the app's own
  `web/src/lib/today.ts`, and sends it to everyone who turned it on. Dead subscriptions are removed.
- **Keys:** the public key is in `web/src/lib/push.ts`; the private key is a Worker secret, never in the repo
  (a local copy lives in `~/.vachanamrut-vapid-private.json`).

```bash
# once: table + secrets
cd web && npx wrangler d1 execute vachanamrut-feedback --remote --file schema.sql
cd push-worker && npm install
npx wrangler secret put VAPID_PRIVATE < ~/.vachanamrut-vapid-private.json
npx wrangler secret put SEND_KEY          # any long random text
# deploy the sender (the app deploys with `npm run deploy` in web/)
cd push-worker && npx wrangler deploy
# send now, to test (ignores "already sent today"):  open  https://vachanamrut-push.<account>.workers.dev/send?key=<SEND_KEY>
```

Local end-to-end test (real push in a visible Chrome window): run `npx wrangler pages dev dist --port 8788` in `web/`
and `npx wrangler dev --test-scheduled --port 8787 --persist-to ../web/.wrangler/state` in `push-worker/`
(with `push-worker/.dev.vars` holding `VAPID_PRIVATE='…'` and `SEND_KEY=…`), then `node scripts/push.check.mjs` in `web/`.

## Data

- `python3 scripts/scrape.py` → `data/topics.json`, `data/subtopics.json` (quotes per topic/subtopic) from
  [anirdesh.com](https://www.anirdesh.com/vachanamrut/vach-quotes.php). Re-run to refresh; it resumes where it stopped.
  The app reads it through a link: `web/public/subtopics.json → ../../data/subtopics.json`.
- `python3 scripts/vach_titles.py` → `web/public/vach.json` — Vachanamrut titles by number.
- `parked/feelings/` — `feelings.txt` → `python3 parked/feelings/feelings.py` → `feelings.json` (paused).

## Credits

Quotes: anirdesh.com. Images: Wikimedia Commons, © BAPS Swaminarayan Sanstha, CC BY-SA 4.0 (credited in the app's About section).
