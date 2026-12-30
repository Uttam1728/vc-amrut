# Vachanamrut Amrut Bindu

This app shows quotes ("amrut bindu") from the Vachanamrut as swipeable cards, grouped by topic and by Vachanamrut, for BAPS students. It is written in Gujarati first and built for phones first. It is a Vite + React + TS + Tailwind v4 + shadcn (Base UI) + Motion PWA in `web/`, deployed to Cloudflare Pages. A feedback form posts to a Pages Function that writes to D1.

## Rules (from the user)
- **Never deploy until the user says "deploy".** On "deploy": checks → build → deploy → commit → push (commands: `PROJECT_NOTES.md` → Commands).
- One accent colour per book: Vachanamrut saffron, Swamini Vato honey, Satsang Diksha brick red, Yogi Gita blue, Brahmavidya teal; ♥ stays rose. No other colours.
- Ask before big design choices: recommendation + 2–4 options.

`PROJECT_NOTES.md` (git-ignored, so search skips it; open it by path) holds data notes, what's built, decisions and commands. Don't read it whole: open only the section you need (Data · What's built · Decisions & reasons · Commands · Promo video · Open / ideas).

## Run / check / deploy (from `web/`)

```bash
npm run dev -- --host --port 5174   # local (a Vite lock allows one dev server per project; reuse a running one)
npx tsc -b                          # typecheck (part of npm run build)
npm run lint                        # oxlint (baseline: 4 errors in ui/button.tsx, components/glass.tsx)
npm run build                       # → web/dist
```
Deploy only when the user asks. The deploy commands are in PROJECT_NOTES.md → Commands.

## File map: open the small file that owns the feature

| File | Owns |
|------|------|
| `web/src/App.tsx` | Shell: data load, route → screen, search results, sections per screen, desktop sidebar, loading skeleton |
| `web/src/lib/data.ts` | Shared types (Data, Section, ByVach), screen names (HOME/TODAY/SAVED/VACHS…), today's picks, Vachanamrut numbering/labels/codes, titles, IMAGES, `useDesktop` |
| `web/src/lib/updateReady.ts` | `keepUpdated`: silent background update, then a reload on the same screen |
| `web/src/lib/diksha.ts` / `books.ts` | Satsang Diksha's data shape and topic groups / the book chooser's cards and counts |
| `web/src/features/reminder.tsx` | Daily reminder switches and Home card (one per book) |
| `web/src/lib/search.ts` | Gujarati search: matching and ranking (topics → subtopics → quotes) |
| `web/functions/api/admin.ts` | Owner's page `/api/admin`: Google sign-in, feedback list, mark done |
| `web/src/features/nav.tsx` | Phone tab bar, folded side rail, sidebar links, header buttons (theme / text size / glass) |
| `web/src/features/pickers.tsx` | Topic/subtopic pickers (desktop combobox, phone sheet) |
| `web/src/features/topic-view.tsx` | Topic/Today/Saved/one-Vachanamrut screen, PDF button, desktop list, "on this page" rail |
| `web/src/features/quote-card.tsx` | Quote card, card actions, share menu, feedback sheet, add-to-list menu, VachRef, Highlight |
| `web/src/features/home.tsx` | Home page, Today carousel, install hint, share-app button, search input + results |
| `web/src/features/browse.tsx` | Topics tab, Vachanamrut tab, shared `GroupedPage` (sliding tabs + scroll-spy) |
| `web/src/features/deck.tsx` | Swipe card deck, rolling counter, jump sheet with reorder |
| `web/src/lib/store.ts` | localStorage/hash state: route, saved, lists, theme, text size |
| `web/src/lib/shareCard.ts` / `print.ts` | Share picture cards / PDF (print + canvas PDF on phones) |
| `web/src/lib/quoteLinks.ts` / `translit.ts` | Short `#a=` links / English↔Gujarati search |
| `web/src/components/ui/*`, `components/glass.tsx`, `components/liquid-glass/*` | shadcn primitives; the liquid-glass effect (`engine.ts` is large, open it only when needed) |
| `web/public/sw.js` | Service worker (offline) |
| `web/functions/api/feedback.ts` | Feedback API → D1 (`schema.sql`, `wrangler.toml`) |

Features import from each other (for example home → quote-card → deck). `lastVach` in `data.ts` is changed only through `setLastVach`, because imported bindings are read-only.

## Never read the big data files whole

`data/subtopics.json` and `web/public/subtopics.json` (the second links to the first) hold about 3 MB of Gujarati. Never `cat` or Read them. If you need something from them, grep with a narrow pattern or use a short script that prints counts or a few keys. The same applies to `parked/feelings/*.json`.
`.ignore` hides `data/subtopics.json`, `parked/`, `mockups/` and the vendored `components/liquid-glass/` (~310 KB) from repo-wide search; search them only by exact path, and only when the task is about them.
**Before removing or renaming anything (a package, export, file), also grep `web/src/components/liquid-glass/` by path**: repo-wide search can't see it (it uses `@ui-sdk/*`, for example).
