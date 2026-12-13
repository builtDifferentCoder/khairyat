# Khairyat fix pack (12 Dec 2026): read fully before coding

The owner tested the live app. Fix all of the below. Mockups for the new parts are in `design/still-alive-fixes/mockups/` (reference markup from a design tool; ignore `<x-dc>`, `support.js`, `.dc.html` links). Same workflow and testing rules as before (targeted tests locally, full suite in CI, screenshots of every changed screen at 390 and 1440 in light and dark compared with the mockups before each PR).

## 1. Push notifications don't turn on (bug, highest priority)

"Turn on notifications" shows "Something went wrong. Please try again in a minute." Find the real cause and fix it end to end. Check in this order, and prove each with a test or a log:
1. VAPID public key reaches the browser (env var present in the client bundle) and the private key exists on the server. If an env var is missing, show the owner a precise "Needs you" step instead of a generic error.
2. The service worker is served from the site root (`/sw.js`, correct `Content-Type`, `Service-Worker-Allowed: /`) and is NOT redirected or rewritten by the next-intl/locale proxy, auth middleware or headers config. Exclude `/sw.js`, `/manifest.webmanifest` and icons from the proxy matcher.
3. `navigator.serviceWorker.register` succeeds, `pushManager.subscribe` succeeds with the right `applicationServerKey`.
4. Saving the subscription works: `push_subscriptions` only grants SELECT to authenticated, so the insert must go through a server action/route using the service role after verifying the user. Upsert on endpoint.
5. A real test push arrives (add "Send me a test notification" in Settings).

Replace every generic error with a specific, human message and a next step: permission denied ("Notifications are blocked for khairyat.com. Here's how to allow them in Chrome / Safari / Edge / Firefox"), unsupported browser, iPhone not added to Home Screen, server not configured, network error (with retry). Log the technical error to Sentry. Add unit tests for each error mapping and an e2e test with a mocked PushManager.

## 2. No underlines on buttons

Buttons and button-styled links must never be underlined ("Continue for now" and others are). Text links: no underline by default, underline on hover/focus only, except links inside paragraphs of legal pages. Fix at the base-style level, then add to the UX audit: any element styled as a button (has the button classes / role=button / `<button>`) must have `text-decoration: none` in all states.

## 3. Desktop layout (currently a phone column with half the screen empty)

From 1024px up, use the layout in `D1Desktop.html`: left sidebar (logo, Today, My people, Looking out for with an alert count badge, Settings, donate card at the bottom) and a content area up to 1120px wide using a 12-column grid: Today card (7 cols) + My people card (5 cols), then a full-width "Looking out for" section with cards in a 3-column grid. 768–1023px: sidebar collapses to icons, cards stack to 2 columns. Below 768px: the phone layout with a bottom tab bar of four items (Today, My people, Looking out for, Settings; see `A11LookingOutFor.html`). Add a UX-audit check that on ≥1280px the main content uses at least 70% of the viewport width.

## 4. Both sides of the app: "My people" and "Looking out for"

Every account can be on both sides:
- **My people:** the people I added to be told if I go quiet (already exists).
- **Looking out for (new):** the people who added ME. Linking: when someone accepts an invite while signed in, or later signs up/signs in with the invited email, set `people.contact_user_id` to their user id (match on verified email, case-insensitive). Show pending requests ("Omar wants you as one of his people", Accept / Decline) at the top.
- Each card shows that person's status today: Checked in (time) / Waiting (asked at X, has until Y) / Missed (with "Call" if they shared a number, and "I've reached them") / Paused / Not asked yet. **All times in the viewer's own timezone**, with the other person's local time in brackets where useful ("16:00 your time (11:00 London)").
- Privacy: a person only sees status for owners who added them AND whom they accepted. Add a server-side check and an RLS-safe query path (service role behind an authorised server function, or a security-definer function limited to `contact_user_id = auth.uid()` and `status = 'accepted'`). Unit-test that a non-accepted or removed person sees nothing.
- Missed alerts to linked people go by push (if subscribed) and email.
- The "Looking out for" badge in the nav shows the number of missed check-ins needing attention.

## 5. Time-aware Today screen and first day

- Greeting follows the user's local time: Good morning (05–12), Good afternoon (12–17), Good evening (17–05). No "Good morning" at 23:30.
- If today's deadline has passed and the user checked in: "You're done for today" + next ask time (see D1Desktop). If they signed up after today's alert time, don't create a check-in for today; show "Your first 'Still alive?' is tomorrow at 09:00." If missed: the missed state from BUILD.md.
- Show the timezone label next to times where it helps ("11:00 Karachi time").

## 6. Pickers: no typing times or timezones (see `A12Pickers.html`)

- **Timezone:** a searchable dropdown listing every IANA timezone (`Intl.supportedValuesOf('timeZone')`), shown as city name + region + current offset ("Karachi · PKT · GMT+5"), searchable by city, country and abbreviation, keyboard accessible (combobox/listbox pattern), auto-detected default marked "Detected". On phones it opens as a bottom sheet with the search field focused.
- **Times** (ask me at, remind me at, tell my people after): pick from a list, never type. Ask time: every 15 minutes across the day, scrollable list centred on the current value. "Remind me" and "Tell my people after" are option lists with plain labels ("After 1 hour 15 minutes", "After 2 hours", …), validated so the reminder comes before the alert. Use these pickers in onboarding and Settings.

## 7. UX audit additions

Add checks for: no underlined buttons; every page has a visible primary action or a clear empty state; desktop width usage (above); no generic "Something went wrong" text anywhere in the UI (search the codebase and messages files).

## Order

One PR per numbered section is fine; do 1 first. After each merge, post the plain-English report with any "Needs you" steps (for example VAPID env vars in Vercel, with exact clicks).
