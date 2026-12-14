# Khairyat: accounts, invites, streaks, admin login (owner decisions, 14 Dec 2026)

Read fully and open every file in `design/accounts/mockups/` (reference markup from a design tool: ignore `<x-dc>`, `<helmet>`, `support.js`, `.dc.html` links). These decisions **override** anything in earlier specs (BUILD.md, FIXES.md, CLUB.md) where they conflict. Same workflow and testing rules as before (targeted tests locally, full suite in CI, screenshots at 390 and 1440 light/dark compared with the mockups, UX audit on touched routes, no underlined buttons, skeletons not blank screens).

## 0. Start from a clean database

The owner wants every account and all data removed. Write `scripts/reset-all-data.sql` that, in one transaction, deletes all rows from every app table (profiles, people, checkins, alerts, push_subscriptions, club tables, leaderboard tables, reports, sanctions, audit log, heartbeats, waitlist) and then all users in `auth.users` (and their identities/sessions). Keep the schema, migrations, `app_settings` and Vault secrets. **Do not run it yourself.** Put it in "Needs you" with exact steps for the owner to run it in the Supabase SQL editor, and ask the owner to confirm in chat before the PR that depends on it merges. Remove any code paths that only existed to migrate old accounts.

## 1. Accounts: username + password (+ Google), no email

- **Sign up** (`S1SignUp.html`): name (shown to the user's people and buddies as first name), **username** (unique, case-insensitive, 3–20 chars, `a–z 0–9 _`, live "Available" check, rate-limited), password (min 10 chars, checked against a common-password list). "Continue with Google" stays.
- **No email on accounts.** Supabase Auth needs an email internally: create users with a synthetic, never-emailed address `<user_id>@users.khairyat.invalid` (email confirmation off, no auth emails sent ever). The username lives in `profiles.username` (unique index on lower(username)). Sign-in looks up the username server-side and calls signInWithPassword. Never show or log the synthetic address.
- **Username privacy (strict):** the username is visible only to its owner (account menu). Never in any API response, page, email, notification, admin export to other users, or club payload for anyone else. Admin can see it. Add tests proving no other-user payload contains it.
- **Recovery key** (`S2Key.html`): after sign-up (password accounts), show a key like `KHR-7Q4M-X2PA-9LDT-K8VW` (≥ 100 bits of randomness, unambiguous alphabet), with **Download .txt** (`khairyat-recovery-key.txt` containing the username hint "for @<username>", the key and one line of instructions) and **Copy**; the user must type the last 4 characters to continue. Store only an argon2id (or bcrypt) hash. Not shown again.
- **Forgot password** (`S3SignIn.html` link): username + recovery key → new password → a **new** recovery key is shown the same way (old one invalidated). Settings → "Make a new recovery key" (requires current password).
- **Google accounts:** after first Google sign-in, ask for name (prefilled) and a username; no password and no recovery key (Google is their recovery). They may add a password later in Settings (then they get a recovery key).
- **Security:** generic "Username or password is wrong" (no hint which); rate limit per IP and per username; after 3 failed attempts require Cloudflare Turnstile (`TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`, skip gracefully if unset in dev); sessions in httpOnly cookies; password and key never logged or sent to Sentry. Clear on-screen warning: "Lose your password and your recovery key, and the account can't be recovered."

## 2. Onboarding: adding someone is optional

The "add your first person" step gets **Skip for now**. Until they have an accepted person, Today shows a gentle banner: "Nobody will be told if you miss a check-in. Add someone." (dismissible for 7 days).

## 3. Invites that actually reach people

- Adding someone by **email** sends a real email from **`Khairyat <noreply@khairyat.com>`** (Resend; `reply-to: hello@khairyat.com`): "Hamza added you as one of his people" with **Accept** / **Decline** buttons that work without an account (signed, single-use, 14-day links). Show the send status on My people (Sent / Delivered / Bounced if Resend reports it). Resend's khairyat.com domain must be verified: put exact steps in "Needs you" if `RESEND_API_KEY` or the domain isn't ready, and show a clear message in the app instead of failing silently.
- **Personal invite link** (`S4Invites.html`): each user has `khairyat.com/i/<token>` (random, rotatable in Settings). Opening it shows "Hamza wants you as one of his people". Accepting requires signing in or up (username or Google), then turning on notifications **or** adding an email for alerts (an accepted person with neither can't be alerted, so we must not allow it).
- If the invited email belongs to nobody (accounts have no email), that's fine: they accept by link and then create an account or just receive alerts by email.
- Invites can never be sent "by username" (usernames are private).

## 4. Invites tab with a red badge (`S4Invites.html`)

- Navigation becomes **Today, People, Invites, Club** (phone tab bar; desktop sidebar). **People** contains two segments: *My people* and *Looking out for*. **Settings and Streaks move into the account menu** (section 6).
- **Invites** lists, newest first: requests to be someone's person, and Yep Club / Ghost Room requests (dark ghost tile), each with Accept / Decline inline; plus the "Your invite link" card with Share (Web Share API, copy fallback).
- **Badge:** red (#E5383B) count of pending invites on the Invites tab and sidebar item, "9+" above 9, with an accessible label ("3 new invites"). Also prefix the tab title "(3) Khairyat" and set the PWA app-icon badge (`navigator.setAppBadge`, clear at 0). Live updates via Supabase Realtime (fallback: refetch on focus). New invite also sends a push.

## 5. Streaks (`S5Streaks.html`)

- Streak = consecutive days checked in before the deadline, in the user's timezone. **Paused days don't break it** (they are skipped, not counted). A missed day resets it to 0 (shows 1 after the next check-in). Store `current_streak`, `best_streak`, `streak_updated_on` on profiles; update in the same transaction as the check-in outcome; unit-test DST, timezone changes, pauses, misses, first day.
- **Tiers** (name: day range → shown as current / next goal):
  - **Fresh Pulse** 1–6 → x/7
  - **Still Breathing** 7–29 → x/30
  - **Sunriser** 30–99 → x/100
  - **Unkillable** 100–364 → x/365
  - **Immortal** 365–999 → x/1000
  - **Eternal** 1000+ → "1000+"
- Today shows a chip "12/30 · Still Breathing →" opening the **Streaks** page: plum card with tier name, big count / goal, progress bar (`role="progressbar"`), "18 more days to Sunriser · Best ever: 21", then the ladder (done ✓, current "Now", locked). Tier-up: a short celebration on Today (no confetti libraries; respect reduced motion) and a push "You're a Sunriser now."
- Optional and nice: a small tier badge on the user's own Yep Club ghost tooltip (tier name only, no numbers to strangers).

## 6. Account button (`S6Account.html`)

A circle with the first letter of the user's name (sun yellow, plum letter) top-right on phone and desktop. Opens a menu: avatar, **name**, **@username** with "Only you can see your username", then **Streaks**, **Settings**, **Sign out** (coral-red text). Proper menu semantics (button with aria-expanded, menu/menuitem roles, Esc closes, focus returns, click outside closes).

## 6a. Signed-in users never see the public website

- When signed in, visiting `/` (the marketing home page), `/login`, `/signup`, `/i/<token>` landing intros or any other signed-out-only page redirects server-side (in the proxy/middleware, before any HTML is sent, so there is no flash) to **Today**. They can only see the home page again after signing out.
- Exceptions that stay reachable when signed in: `/privacy`, `/terms`, invite/alert/accept links (they handle the signed-in case themselves), `/api/*`, `/admin` (separate admin session).
- After sign-in and after sign-up (once onboarding is done) always land on Today; after sign-out land on the home page. The logo links to Today when signed in, to `/` when signed out.
- E2E test: signed in → open `/`, `/login`, `/signup` → URL is Today with no home-page content ever painted; signed out → `/` shows the home page. (The earlier fix #31 did this for the old auth; make sure it works with username and Google sessions and doesn't regress.)

## 7. Admin login: email + password from env only

- `/admin` login form: email + password only (no Google, no magic link). Credentials come from Vercel env: `ADMIN_EMAIL` and `ADMIN_PASSWORD_HASH` (argon2id/bcrypt hash; add `npm run admin:hash-password` that prints a hash). Plaintext admin passwords are not supported.
- Separate admin session (signed httpOnly cookie, 8 h, `SameSite=Strict`), not a Supabase user. Rate limit + lockout after 5 failures for 15 min. Wrong credentials and non-admins see the same generic error; other /admin URLs 404 without a session.
- Remove the `admins` table UI, ADMIN_EMAILS and admin-management screens (single owner admin). Keep `admin_audit_log`.
- **Admin navigation:** Overview, Users, **Yep Club** (its own section with: Club overview, Reports, Flagged, Leaderboard, Club settings and the kill switch, Members), Waitlist (only if kept). The user profile page shows username, name, timezone, streaks, people, check-ins, alerts, push status, and a Club tab.

## 8. Order

Do these as PRs in this order, after the PR you're currently on: `chore/reset-data-script` → `feat/username-accounts` (1, 6, 6a) → `fix/optional-first-person` (2) → `feat/invites-tab` (3, 4) → `feat/streaks` (5) → `feat/admin-env-login` (7). Then continue the club work from CLUB.md, adapted to these rules (club requests appear in the Invites tab; the club section lives under Yep Club in admin). After each merge: plain-English report with exact "Needs you" steps (env vars: TURNSTILE keys, ADMIN_EMAIL, ADMIN_PASSWORD_HASH; Supabase: disable email confirmations and auth emails; Resend domain).
