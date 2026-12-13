# Khairyat: The Yep Club and the Ghost Room (+ admin)

Read this whole file and open every file in `design/club/mockups/` before writing code. They are reference markup from a design tool: ignore `<x-dc>`, `<helmet>`, `support.js` and `.dc.html` links; rebuild with real components and tokens. CLAUDE.md and the testing rules from `design/still-alive/BUILD.md` section 0 apply (targeted tests locally, full suite in CI, screenshots of every changed screen at 390 and 1440 in light and dark compared with the mockups before each PR, UX audit on touched routes).

**Prerequisite:** all of `design/still-alive-fixes/FIXES.md` must be merged first (push notifications working, desktop layout, both sides of the app). If anything there is unfinished, finish it before starting here.

The product is still called **Khairyat** (khairyat.com). It is for everybody, not only people who live alone.

---

## 1. Copy updates to existing screens (first, small PR `fix/welcome-copy`)

- Welcome screen (`mockups/A1Welcome.html`): H1 "Still alive? Prove it. Once a day." Body: "One tap tells your people you're good. Skip it, and they come looking. Add 3 people and you unlock the Yep Club, full of strangers who are just a letter."
- Website hero: same H1 and body. Remove every "Live alone?" / "people who live alone" phrasing from the website, emails, messages files and docs/content.md. "Who it's for" section becomes: anyone who wants someone to notice if they go quiet: students, people who moved for work, travellers, night-shift workers, everyone.

## 2. What the feature is

- **The Yep Club** unlocks when a user has **3 accepted people** (invited is not enough). Joining is opt-in: a short join screen with the club rules, an 18+ confirmation (date of birth, under-18s cannot join; store only `is_adult` and the year), Members do **not** choose their country: it is detected automatically (see section 4a) and shown read-only: "Showing as: Canada (detected from your connection)".
- In the club everyone appears only as **a capital letter (first letter of their display name) and a country**, drawn as a ghost (see mockups). Never show names, cities, timezones, check-in times, streaks, emails or user ids to strangers.
- A member can **send a request** to another member. If accepted, the pair gets **exactly one Ghost Room, ever**.
- **The Ghost Room** (dark theme, mockups G2–G6, D3): both must be present; the 5:00 timer starts on the server when both have entered; live text chat; at 0:00 each person picks **Keep** or **Ghost** in secret within 10 seconds (no pick = Ghost).
  - **Both Keep:** they become **buddies**; first names are revealed to each other; they can keep chatting in a normal buddy chat and may add each other as people.
  - **Anyone Ghosts:** the room and everything in it is gone; the two are **permanently greyed out** for each other ("Ghosted"); they can never request each other again.
- **Most Kept** leaderboard (G7): weekly, counts Ghost Rooms that ended with both Keep. Resets Monday 00:00 UTC. Top 3 get a glowing ring on their ghost for the following week. Rewards are badges only (no money, no prizes).
- Desktop: `D2Club.html` (club grid + request card + leaderboard in the app shell) and `D3GhostRoom.html` (full-screen dark room: timer and ghosts on the left, chat on the right). Phone: G1–G7. Add **Yep Club** to the sidebar and a **Club** tab in the phone tab bar (Today, People, Watching, Club, Settings: shorten labels to fit, keep 44px targets).

## 3. Ghost Room theme

- Separate dark theme scoped to the club's dark surfaces and the room: background #07060B, surface #14121C, text #F4F1FA, muted #A39CB5, accent "mint" #7CF5C8 (keep / live / primary), countdown red #FF7A8A (last 30 s and the decision screen), ghosted black #000000 with grey ghost #2A2636.
- Heading font **Space Grotesk** 500/700 (only inside the Ghost Room and dark club cards); body stays Nunito Sans.
- Glow is allowed here only: mint drop-shadow on the timer ring, the #1 leaderboard ghost and the primary mint button.
- **Ghost background:** faint tilted ghost silhouettes (4–5% opacity, a few mint) as a repeating SVG pattern behind every dark screen. Build it once as a component (`<GhostPattern />`, `aria-hidden`, `pointer-events: none`, behind content via an isolated stacking context).
- Ghost avatar component: the ghost SVG path from the mockups with the capital letter centred; variants: default, buddy (green #3CCB7F), ghosted (grey, 55% opacity), glowing (#1).
- Timer: SVG ring draining clockwise; `role="timer"` with an accessible label; pulses in the last 30 s (respect `prefers-reduced-motion`: no pulse, just the colour change).

## 4. Data model (migration; RLS on every table; strangers never get each other's user ids)

- `club_members`: user_id (pk), public_id (random uuid used in every client payload instead of user_id), letter (char 1), country_code (ISO 3166-1 alpha-2 or null = unknown; server-set only, never writable from the client), is_adult, birth_year, rules_accepted_at, joined_at, status (`active` | `suspended` | `banned`), suspended_until, ring_until (glow badge).
- `club_pairs`: id, member_a, member_b (stored ordered so each pair is unique), requested_by, state (`requested` | `declined` | `ready` | `in_room` | `kept` | `ghosted` | `expired`), created_at, responded_at, kept_at, ghosted_at. Unique (member_a, member_b): a pair can only ever have one row → one room ever. `declined` and `expired` may be re-requested once after 30 days (configurable); `ghosted` never.
- `ghost_rooms`: id, pair_id (unique), opens_until (entry window, default 10 minutes after the second person is notified), a_entered_at, b_entered_at, started_at, ends_at (= started_at + 5 min), decide_until (= ends_at + 10 s). **Deleted** (cascade) once the outcome is recorded.
- `ghost_room_choices`: room_id, member_id, choice (`keep` | `ghost`), chosen_at. Server-only table; never readable by clients; the server reveals only the final outcome.
- `ghost_room_stats` (kept forever, no content): pair_id, started_at, ended_at, both_entered, outcome (`kept` | `ghosted` | `no_show`).
- `buddy_messages`: id, pair_id, sender_member_id, body (≤ 1000 chars), created_at, deleted_at. Only for kept pairs. Deletable by the sender; deleted with the account.
- `club_reports`: id, reporter_member_id, reported_member_id, pair_id, source (`ghost_room` | `buddy_chat` | `profile`), reason, details, transcript (jsonb, provided by the reporter's device; mark it "unverified, supplied by reporter"), status (`open` | `actioned` | `dismissed`), created_at, resolved_at, resolved_by, resolution_note. Transcript is deleted 30 days after the report is resolved (scheduled job).
- `club_sanctions`: id, member_id, type (`warning` | `suspension` | `ban` | `leaderboard_removal`), reason, starts_at, ends_at, created_by, report_id.
- `leaderboard_weeks` / `leaderboard_entries`: week_start, member_id, kept_count, rank, badge_awarded. Live board computed from `ghost_room_stats`; snapshot written at reset.
- `app_settings` (single row or key/value, admin-editable): ghost_room_enabled (bool, kill switch), club_enabled, requests_per_day (default 10), rooms_per_day (default 5), rerequest_after_days (30), blocked_terms (text[]: crypto, bitcoin, gift card, western union, send money, wire transfer, cash app, onlyfans, telegram, whatsapp, snap, instagram, …), leaderboard_top_n_badge (3).
- `blocks`: blocker_member_id, blocked_member_id: a block hides each other everywhere in the club, immediately, and greys out the pair.

## 4a. Country detection (users cannot set it)

- Detect the country on the server from Vercel's `x-vercel-ip-country` header (or `geolocation()` from `@vercel/functions`) when the user joins the club. Store only the ISO country code; **never store the IP address**.
- `club_country_checks`: member_id, country_code, checked_at (one row per sign-in, keep 30 days). On each sign-in record the detected country. If a different country is detected on at least 3 sign-ins across 7 days, update `club_members.country_code` (people who really moved get updated; a single trip doesn't change it).
- Missing header (local dev, unknown): country is null and the ghost shows without a country label ("Somewhere").
- No API, server action or form accepts a country from the client. RLS: clients cannot update `country_code`.
- Flag for admin when the detected country doesn't fit the user's timezone region (likely VPN) and when the country changes more than twice in 30 days.

## 5. How the Ghost Room works (technical)

- **Transport:** Supabase Realtime **Broadcast** on a private channel `ghost:{room_id}` with Realtime Authorization (RLS on `realtime.messages`) so only the two members of that room can join, and only between `started_at` and `decide_until`. Broadcast messages are relayed, **never written to a table**. Use Presence to know both are present.
- **End-to-end encryption:** on entering, each client creates an ephemeral key pair (Web Crypto ECDH P-256), exchanges public keys over the channel, derives a shared AES-GCM key, and encrypts every message. The server only ever relays ciphertext. Keys live in memory only.
- **Server-authoritative timer:** the server sets `started_at`/`ends_at` when the second person enters; clients sync to server time (offset from a `/api/time` call) and display the countdown; the channel rejects messages after `ends_at`.
- **Filters (client-side, both directions, because the server can't read messages):** detect phone numbers, emails, URLs, @handles and the `blocked_terms`; on send, warn and blur those parts; on receive, render them blurred with the mint notice "Contact details are hidden in the Ghost Room. Pick Keep at the end to stay in touch." Text only, max 500 characters per message, max 20 messages per minute. No images, files, links or voice.
- **Leaving:** closing the app doesn't stop the timer; the person can rejoin until `ends_at`. If one person never enters within the entry window → `no_show`, the pair returns to `ready` once (one retry), then `expired`.
- **Decision:** at `ends_at` both clients show the choice screen; choices are posted to a server action; at `decide_until` (or when both have chosen) the server computes the outcome, writes `ghost_room_stats`, updates `club_pairs`, deletes the room and choices, and broadcasts only the outcome. Reveal names (first name of display_name) only on `kept`.
- **Reporting from the room:** the client keeps the decrypted transcript in memory only, until 10 minutes after the outcome. The report button (always visible in the room, and on the Kept/Ghosted screens for those 10 minutes) uploads that transcript with the report. After 10 minutes the in-memory copy is gone and only a report without a transcript is possible.
- **Notifications** (push, then email fallback): "M wants a Ghost Room with you", "Your request was accepted. Enter the Ghost Room together within 10 minutes.", "M is in the Ghost Room. The timer starts when you enter." Never include names in pushes to strangers.
- **Rate limits** from `app_settings`, enforced on the server. The kill switch closes open rooms gracefully ("The Ghost Room is paused right now.") without breaking the rest of Khairyat.

## 6. Safety rules (non-negotiable)

- 18+ only. Club rules screen on joining (be kind, no sharing addresses, no money talk, no harassment, reports are reviewed) and in the Terms.
- Block and report are always one tap away: in the room, on the result screens, in buddy chat, on a member's tile.
- Suspended or banned members disappear from the club and the leaderboard; their open requests are cancelled.
- Strangers only ever see letter + country + ghost state. Add unit tests proving no club API response to a non-buddy contains user_id, email, display name, timezone or check-in data.
- Update Privacy and Terms: "We detect your country from your connection to show it in the Yep Club. We don't store your IP address." Also what the club stores (membership, requests, room metadata, buddy messages, reports with reporter-supplied transcripts kept until 30 days after resolution), that Ghost Room messages are end-to-end encrypted and never stored, and that admins cannot read Ghost Room chats except transcripts attached to a report.

## 7. Admin additions (extend the existing /admin)

Same admin login and access rules as BUILD.md section 6. Every action below goes into `admin_audit_log`.

- **Club overview:** members, newly unlocked this week, requests sent / accepted / declined / ignored, Ghost Rooms opened / finished / no-shows, outcomes (kept vs ghosted, keep rate), busiest hours and countries, open reports count, active sanctions.
- **Reports queue:** list of open reports (newest and most-reported first); detail shows the reason, the reporter-supplied transcript (labelled unverified), both members' club history (rooms with dates and outcomes, previous reports and sanctions). Actions: dismiss, warn, suspend from the club (1, 7, 30 days or custom), ban from the club, ban from Khairyat entirely, remove from leaderboard. A note is required for every action.
- **Automatic flags** (shown as a "Flagged" tab): country doesn't match timezone region (likely VPN) or changed more than twice in 30 days, many requests in a short time, ghosted in most rooms, 2+ reports in 30 days, frequent blocked-term or contact-detail warnings (clients send a counter event, never the text), many blocks received.
- **Settings:** the Ghost Room kill switch and club switch (big, with a confirmation), rate limits, re-request delay, blocked terms list (add/remove), leaderboard badge count.
- **Leaderboard:** live week and past weeks with winners; remove an entry (with reason); grant or remove the ring badge.
- **User profile (existing page) gets a Club section:** letter, detected country with its recent detection history, adult flag, status, buddies count, room history (date, outcome, never content), reports made and received, sanctions, and the same moderation actions.
- Admins can never read Ghost Room messages or buddy chats, except the transcript or messages attached to a report. There is no "view chat" anywhere in admin.

## 8. Tests (targeted locally, everything in CI)

- Unit: pair state machine (request → accept → room → kept/ghosted/no_show/expired, one room ever, re-request rules), outcome logic (keep+keep, keep+ghost, ghost+ghost, no pick, one no-show), timer edges, rate limits, kill switch, filter detection (phone formats from many countries, emails, URLs, handles, blocked terms, false positives like times "09:30"), encryption round trip, privacy of every club API response, leaderboard week boundaries and ties, transcript deletion after 30 days, country detection (header present, missing, 3-in-7-days update rule, one-off trip ignored, client can never set it).
- E2E with two browser contexts and a fake clock: full room ending Kept (names revealed), ending Ghosted (greyed out both sides, can't re-request), report from the room with a transcript, block, kill switch mid-room, non-adult can't join, member with 2 accepted people can't join.
- UX audit on every new route, both themes; screenshots of every new screen at 390 and 1440 compared with the mockups.

## 9. Order

1. `fix/welcome-copy` (section 1)
2. `feat/club-foundation`: tables, RLS, settings, club join flow, club grid, requests, blocks, notifications, admin settings + kill switch
3. `feat/ghost-room`: the room, encryption, timer, filters, decision, outcomes, reporting, buddy chat
4. `feat/club-leaderboard`: Most Kept, weekly reset, badges
5. `feat/club-admin`: overview, reports queue, flags, leaderboard admin, user profile club section, Privacy and Terms updates

One PR each, CI green, squash-merge, plain-English report with a "Needs you" list after each (for example: enabling Realtime Authorization in Supabase, with exact clicks).
