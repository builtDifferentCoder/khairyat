# Build spec: Khairyat (daily "Still alive?" check-in)

> **Name: the product is called Khairyat, at https://khairyat.com. Do not rename anything. "Still alive?" is only the question the app asks every day (notification text and the Today screen), never the product, app, logo, page title or package name. Use "Khairyat" everywhere a name appears: logo, app name in the PWA manifest, page titles, emails ("Khairyat <hello@khairyat.com>"), push notification title.**

The owner has pivoted Khairyat. Read this whole file, `design/still-alive/DESIGN.md`, and open every file in `design/still-alive/mockups/` before writing code. CLAUDE.md rules still apply (branch per feature, PR, CI, squash-merge, feature report, tokens only, no hardcoded strings), with the testing changes below.

---

## 0. New working rules (add these to CLAUDE.md and AGENTS.md in the first PR, so they stay permanent)

### Testing: strict on quality, cheap on time

The last builds shipped many UI and UX bugs. From now on quality checks are stricter, but you run far fewer tests locally.

**Locally, run only what your change touches:**
- `npm run typecheck` and `npm run lint` (fast, always).
- Unit tests for the files you changed only: `npx vitest run <paths>` or `vitest related <changed files>`.
- Playwright only for the specs covering the routes you changed: `npx playwright test <spec> --project=<one project>`. Never run the full e2e matrix locally.
- `npm run ux:audit -- <routes you changed>` (see below).
- Never regenerate all visual snapshots locally. Update only the snapshots for screens you changed (`--update-snapshots` on that spec).
- **The full suite (all unit, all e2e, all snapshots, axe on every route, build) runs in CI only.** Push and let CI do it. If CI fails, fix and rerun only the failing spec locally.

**UX audit (new, required): `tests/e2e/ux-audit.spec.ts` + `npm run ux:audit`.** For every route (accept a route filter via env or argv), at widths 320, 375, 390, 768, 1024 and 1440, in light and dark:
1. **Pointer cursor:** every `a[href]`, `button:not(:disabled)`, `[role=button]`, `[role=switch]`, `[role=tab]`, `summary`, `label[for]`, `select`, `input[type=checkbox|radio]` and anything with an onClick has computed `cursor: pointer`. Disabled controls have `cursor: not-allowed`. Also add a global base style so this is true by default.
2. **No horizontal scroll:** `document.documentElement.scrollWidth <= innerWidth`.
3. **Nothing clipped or overlapping:** no element's text overflows its box (`scrollWidth > clientWidth` on text containers without intended truncation), and no two interactive elements overlap (bounding boxes).
4. **Touch targets:** every interactive element is at least 44×44px on widths ≤ 768.
5. **Focus visible:** tab through the page; every focused element shows a visible focus ring (outline or box-shadow differs from unfocused).
6. **Hover/active states exist** on buttons, links and cards (computed style changes on hover).
7. **axe:** zero serious or critical violations.
8. **No console errors** and no failed network requests during load.

It runs in CI on every route. Locally, run it only for routes you touched.

**Look before you push.** For every screen you changed, take Playwright screenshots at 390 and 1440, light and dark, open them and compare against the mockup. Fix anything that looks off (spacing, alignment, wrapping, cut-off text, wrong colours, empty or loading states missing). List the screens you checked in the PR.

**Every screen needs all its states:** loading (skeleton, not a spinner over a blank page), empty, error (with a retry), success, long content (a 40-character name, 5 people), and slow network. Cards that link somewhere are fully clickable (the whole card), with hover and focus states.

**Visual snapshots:** keep only key screens at 390 and 1440, light and dark. Drop the Urdu matrix (the app is English only for now).

---

## 1. Clean out the old product (PR: `feat/still-alive-foundation`)

- Remove parents, contacts-for-parents, family plans, pricing, payments, trials, the WhatsApp engine (client, webhook, templates, manual mode, simulator) and their routes, tests, copy and env vars. Keep a small `NotificationChannel` interface (`push`, `email`) so WhatsApp can be added back later as a third channel.
- Keep: Next.js app, Supabase auth (magic link + Google), the pg_cron + pg_net tick setup, Resend, Sentry, /api/health, theme switching (system/light/dark), next-intl with English only, the waitlist table.
- Database: write a migration that **first exports** (documents how to export) any rows in the old tables, then drops the old product tables (accounts, parents, contacts, checkins, alerts, message_log, whatsapp tables). **Do not drop `waitlist`.** If any old table has rows that look like real users (not test data), stop and ask the owner before dropping.
- Rewrite design tokens, fonts and base components to DESIGN.md (Nunito / Nunito Sans, colours, radii, pressable button, inputs with focus ring, chips, cards, tab bar). Global `cursor: pointer` rule for interactive elements. Update /dev/ui to show every component in every state, light and dark.
- Add the testing rules (section 0) to CLAUDE.md and AGENTS.md, plus `npm run ux:audit`.

## 2. Data model (same PR)

New migration, row-level security on everything; users only see their own rows; contacts see nothing via the API except through signed tokens.

- `profiles`: user_id (pk, auth.users), display_name, timezone (IANA, e.g. `Europe/London`), checkin_time (local time, default 09:00), reminder_after_minutes (default 75), alert_after_minutes (default 120), paused_until (nullable), created_at, deleted_at.
- `people` (the user's contacts): id, owner_id, name, email, relationship (optional), status (`invited` | `accepted` | `declined` | `removed`), invite_token_hash, invited_at, accepted_at, contact_user_id (nullable: set when the person also has a Khairyat account, so they can get push), timezone (nullable, from their account or browser on accept). Max 5 active per owner (enforced on the server).
- `checkins`: id, user_id, local_date, ask_at, remind_at, alert_at (all UTC timestamps computed from the user's timezone, DST-safe), checked_in_at, status (`pending` | `checked_in` | `missed` | `paused`), unique (user_id, local_date).
- `alerts`: id, checkin_id, person_id, channel (`push` | `email`), sent_at, delivery_status, resolved_at, resolved_by_person_id. One "I've reached them" resolves the checkin for everyone.
- `push_subscriptions`: id, user_id, endpoint (unique), p256dh, auth, user_agent, created_at, last_success_at, failed_count. Remove after repeated 404/410.
- `admins`: id, user_id (nullable), email (unique), role (`owner` | `admin`), created_at, added_by. **Admin access = the signed-in email is in `ADMIN_EMAILS` (env, comma-separated) OR has a row in `admins`.** On first admin login, upsert the env emails into `admins` with role owner.
- `heartbeats` (keep or recreate) for the scheduler.

## 3. The app (PR: `feat/still-alive-app`)

Build screens to the mockups, phone-first, with the tablet/desktop layout from DESIGN.md.

- **Onboarding:** Welcome (A1) → Sign in (magic link + Google, same style) → "When should we ask?" (timezone auto-detected with `Intl.DateTimeFormat().resolvedOptions().timeZone`, searchable timezone picker, check-in time, reminder, alert-after; plain-English preview "We'll ask at 09:00 London time and tell your people at 11:00") → Notifications (A2) → First person (A7) → Today.
- **Push notifications (web push, free):** PWA manifest + service worker; VAPID keys via env (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT=mailto:hello@khairyat.com`); `web-push` on the server. Notification "Still alive?" with an action button **"Yep, still here"** that checks in from the notification (service worker posts to an authenticated check-in endpoint using a short-lived signed token in the payload) and a default click that opens Today.
  - iPhone: push only works after "Add to Home Screen". Detect iOS Safari not in standalone mode and show a friendly step-by-step "Add Khairyat to your Home Screen" sheet before asking for permission. Android/desktop: ask directly.
  - Handle denied permission with a clear recovery screen ("Notifications are off. Here's how to turn them back on.") and show a warning banner on Today while push is not working.
- **Today (A3/A4):** before check-in, the big Yep button, "Tap by {alert time}", who will be told, streak; after check-in (A4) with the week strip; paused state; missed state ("We told Sara and Bilal at 11:00. Tap Yep to let them know you're fine." which also notifies them that you're okay).
- **My people (A6), Add someone (A7):** add by name + email (on Android/Chrome offer the Contact Picker API where supported, otherwise hide that button), statuses, resend invite (rate-limited), remove.
- **Settings (A8):** timezone (top), ask time, tell-my-people-after, remind-me-at, pause (with "until" date), account email, delete my account (typed confirmation, deletes everything), donate card (link from `NEXT_PUBLIC_DONATE_URL`; hide the card if unset), safety line.
- Changing timezone or times recalculates today's pending check-in correctly (never double-asks, never skips).

## 4. People, alerts and the scheduler (PR: `feat/still-alive-alerts`)

- **Invite (A9):** email via Resend with an Accept link (`/invite/[token]`, signed, single-use, expires in 14 days). Accept/decline page needs no account. After accepting, offer "Get alerts as notifications": sign up / sign in, link `contact_user_id`, subscribe to push.
- **Scheduler:** the existing pg_cron tick (every minute) calls `/api/cron/tick` (protected by `CRON_SECRET`). It creates today's check-in per user from their timezone, sends the ask push at `ask_at`, the reminder push at `remind_at` if not checked in, and at `alert_at` marks missed and alerts every **accepted** person (push if they have a subscription, else email; email fallback if push fails). Idempotent, safe under overlap (row locks / conditional updates), DST-safe. Write a heartbeat. Paused users are skipped.
- **Alert page (A10):** `/alert/[token]`: "Ali hasn't checked in today", Call button (only if the user chose to share a phone number; otherwise hide), "I've reached him, he's fine" (POST, not GET, so email link previews can't trigger it) which resolves the check-in and tells the other people.
- When the user taps Yep after an alert went out, their people get "Ali just checked in. All good."
- Emails: plain, warm, match DESIGN.md colours; include the safety line and an unsubscribe ("stop being Ali's person") link.
- Unit-test the scheduling math heavily with a fake clock (Europe/London across DST, America/New_York, Asia/Dubai, Australia/Sydney, a user who changes timezone mid-day).

## 5. Website (PR: `feat/still-alive-website`)

Public home page per DESIGN.md "Website", in the StyleRef look, light and dark. Privacy and Terms rewritten for the new product (what we store: email, name, timezone, times, people's names and emails, check-in history, push subscriptions; processors: Supabase, Vercel, Resend, Sentry; delete anytime). Keep the existing waitlist only if the owner wants it; otherwise the CTA goes straight to sign-up.

## 6. Admin (PR: `feat/still-alive-admin`)

- **Separate admin login at `/admin`:** if not signed in as an admin, `/admin` shows its own sign-in page (magic link + Google, admin-styled, says "Khairyat admin"). After sign-in, the server checks `ADMIN_EMAILS` / the `admins` table; anyone else gets a 404 (do not reveal that /admin exists). All admin data is read on the server with the service role; never expose it to the client bundle.
- **Overview:** total users, new users (today / 7 days / 30 days, small chart), active users today, check-ins today (done / pending / missed), check-in rate (7-day), alerts sent (today / 7 days), people invited vs accepted, push subscriptions (working vs failed), paused users, scheduler health (last heartbeat), emails sent today vs the Resend daily limit.
- **Users:** searchable, sortable, paginated table (email, name, timezone, joined, streak, last check-in, people count, push on/off, status). Clicking a row opens the **user profile:** settings, people and their statuses, check-in history (calendar), alerts with delivery results, push subscriptions, and actions: send test notification, pause/unpause, delete user (typed confirmation, logged).
- **Admins:** list admins; owners can add/remove admins by email (env admins can't be removed from the UI). Log every admin action in an `admin_audit_log` table (who, what, when, target).
- **Waitlist:** view + CSV export (if the waitlist is kept).
- Admin pages use the same design system, work on a phone, and pass the UX audit.

## 7. Env vars (document in `.env.example` and the report)

`NEXT_PUBLIC_SITE_URL`, Supabase keys, `RESEND_API_KEY`, `CRON_SECRET`, `ALERT_SIGNING_SECRET`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `ADMIN_EMAILS`, `NEXT_PUBLIC_DONATE_URL` (optional), `SENTRY_DSN` (optional). Remove every WhatsApp and payment variable. Include a script to generate VAPID keys.

## 8. Order and reporting

Do the PRs in order: foundation → app → alerts → website → admin. Each one: targeted local checks only, screenshots reviewed, push, CI green, squash-merge, delete the branch, pull main. After each merge post the plain-English feature report, including a "Needs you" list (env vars to set in Vercel, Supabase SQL to run, Resend settings, VAPID keys) with exact click-by-click steps.
