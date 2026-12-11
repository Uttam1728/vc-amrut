# Daily notification: plan

Goal: every morning, a notification with **today's amrut bindu** (the first of the app's "આજનાં અમૃત બિંદુ"). Tapping it opens Today in the app.
Status: **built** (see README "Daily reminder"). Decided: 9:00 AM India time for everyone · the first of today's 5 ·
title "આજનું અમૃત બિંદુ 🌅" · switch in ⚙ plus a one-time card on Home. The rest of this file is the original plan.

## What works where

| Device | Works? | Condition |
|---|---|---|
| Android, Chrome (browser or installed app) | ✅ | Tap "turn on", then allow |
| iPhone / iPad | ✅ only from the Home Screen app | iOS 16.4 or later, app added to the Home Screen ("Open as Web App" on), tap "turn on", then allow |
| iPhone in a Safari tab | ❌ | Apple allows push only for Home Screen apps; we show "add to Home Screen first" steps |
| Computer: Chrome, Edge, Firefox, Safari | ✅ | Tap "turn on", then allow |

iPhone rules to design around:
- **Asking:** the permission question must come from a tap on our button, never on page load.
- **"Don't Allow":** if someone taps it, iPhone never asks again; they must change it in iPhone Settings → Notifications. So we explain what they'll get *before* asking.
- **Removing the app:** deleting the Home Screen icon also deletes the subscription; adding it again means turning it on again.

## How it works

```
App (button) ──subscribe──▶ /api/push (Pages Function) ──▶ D1 table push_subs
                                                               ▲
Cron Worker "vachanamrut-push" (every morning) ── reads ───────┘
        │ works out today's quote (same formula as the app)
        └──▶ sends an encrypted push to each subscription ──▶ phone's service worker shows the notification
```

1. **The button (app).** "🔔 રોજ સવારે અમૃત બિંદુ" (daily amrut bindu each morning), in ⚙ Settings and as a small card on Home.
   - **Turning on:** `Notification.requestPermission()`, then `pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: VAPID_PUBLIC })`, then POST the subscription to `/api/push`.
   - **Turning off:** `subscription.unsubscribe()`, then DELETE `/api/push`.
   - **On iPhone in Safari (not installed):** the button opens the existing "Add to Home Screen" steps instead.
2. **Service worker (`web/public/sw.js`).** Add a `push` handler (show the notification: title, the quote cut to about 110 characters, the app icon, and a link) and a `notificationclick` handler (focus the open app, or open `/#a=today`).
   - We also send the iOS 18.4+ **Declarative Web Push** format, so iPhones show it even if the service worker has been asleep.
3. **Storing subscriptions (D1).** A new table in the existing `vachanamrut-feedback` database (or a new `vachanamrut-push` database):
   `push_subs(endpoint TEXT PRIMARY KEY, p256dh TEXT, auth TEXT, created_at INTEGER, last_sent INTEGER, fails INTEGER)`.
   It stores no names and no phone numbers, only the browser's push address and its keys. A Pages Function `web/functions/api/push.ts` (POST adds, DELETE removes) gets the same anti-spam limits as feedback.
4. **Sending (new small Worker).** Pages Functions can't run on a schedule, so a separate Worker `vachanamrut-push` gets a cron trigger, e.g. `0 1 * * *` (01:00 UTC = **6:30 AM IST**).
   - **The quote:** it fetches `/subtopics.json` from the live site and picks today's first quote with the **same code as the app**. Move `todays()` and the "every quote once" list into `web/src/lib/today.ts` and import it in both places, so the notification always matches the Today screen. It uses the India date, like the app on Indian phones.
   - **Encryption:** web push needs VAPID signing and payload encryption (aes128gcm). Use a small Web-Crypto library that runs on Workers: `@pushforge/builder` or `web-push-browser`, both with no dependencies. The VAPID private key is a Worker secret (`wrangler secret put VAPID_PRIVATE`), never in the repo.
   - **Expired subscriptions:** if a push comes back 404/410 (the user removed the app or turned it off), delete that row.
   - **Free tier:** Workers allow 100,000 requests a day, D1 is free at this size, and the cron trigger is free.

## Steps

- [ ] 1. Make VAPID keys once (public key in the app, private key as a secret).
- [ ] 2. Move today's-quote picking to `web/src/lib/today.ts`; the app uses it (no visible change).
- [ ] 3. `sw.js`: `push` and `notificationclick` handlers; bump the cache version.
- [ ] 4. D1 table and `functions/api/push.ts` (subscribe and unsubscribe).
- [ ] 5. The button in ⚙ and on Home, with on/off state and the iPhone "add to Home Screen first" path.
- [ ] 6. `push-worker/`: cron Worker (fetch quotes, pick today's, send to all, clean up dead ones).
- [ ] 7. A hidden "send me a test now" button for you, to try it on your Android and iPhone before the daily send starts.
- [ ] 8. Test: Android Chrome, the iPhone Home Screen app, desktop Chrome, turning off, removing the app.
- [ ] 9. On "deploy": deploy the Pages site and `wrangler deploy` the push Worker; update PROJECT_NOTES.md.

About a day of work. Steps 1 to 5 can be tested locally; step 6 runs locally with `wrangler dev --test-scheduled`.

## Not doing (and why)

- **Native app (Capacitor or Xcode).** It would allow widgets and always-on notifications, but needs App Store or Play Store accounts. Web push covers the daily notification without that.
- **WhatsApp or SMS broadcast.** That needs phone numbers, costs money per message, and adds privacy risk.
- **Notifications from the phone alone, without a server.** Neither iPhone nor Android lets a website wake itself up on a schedule (Notification Triggers was dropped), so a server send is needed.

## Decisions for you

1. **Time:** one fixed time for everyone, e.g. **6:30 AM**, or let each person pick a time (more work: an hourly cron and a stored hour per person). My pick: fixed 6:30 AM first, personal times later if people ask.
2. **What it says:** the first of today's 5 (my pick, so it matches the Today screen), or a random one each day.
3. **Wording:** title "આજનું અમૃત બિંદુ 🌅" (today's amrut bindu), with the quote as the text.
4. **Where the button lives:** in ⚙ plus a one-time card on Home (my pick), or only in ⚙.

## Sources

- WebKit: [Web Push for Web Apps on iOS and iPadOS](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/) · [Meet Declarative Web Push](https://webkit.org/?p=16535)
- Apple: [Sending web push notifications in web apps and browsers](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers)
- OneSignal: [Web push for iOS (iOS 26 behaviour, "Don't Allow", removing the icon)](https://documentation.onesignal.com/docs/web-push-for-ios)
- Cloudflare: [Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/) · [Pages can't run cron, use a Worker](https://www.answeroverflow.com/m/1223968184298897418)
- Libraries: [@pushforge/builder](https://github.com/draphy/pushforge) · [web-push-browser](https://cdn.jsdelivr.net/npm/web-push-browser@1.4.2/README.md) · [web.dev: the Web Push protocol](https://web.dev/articles/push-notifications-web-push-protocol)
