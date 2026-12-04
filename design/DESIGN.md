# Khairyat: Design Guide v3, "Ajrak Bold"

This replaces design v2 ("Indigo & Madder"). The owner approved it on 4 Dec 2026 after v2 was rejected by users as cold and empty.

**The mockups in `design/v3/mockups/*.html` are the design.** Match them screen by screen: layout, sizes, colours, borders, copy. They are reference markup written for a design tool (the `<x-dc>` tags and `support.js` won't run in Next.js). Read them for the exact values, then rebuild each screen with real components and tokens. Where a mockup and this guide disagree, this guide wins; where both are silent, take the plainer option and flag it in the report.

| Mockup | Route |
| --- | --- |
| Landing.html | `/` |
| Login.html | `/login` (both the form and the "Check your inbox" state; the boxed preview in the mockup is only there to show the second state) |
| Onboarding.html | onboarding (shows step 2; build steps 1, 3, 4 in the same style) |
| Dashboard.html | `/dashboard` (the dashed "Shown only before WhatsApp is live" box is the not-live notice, styled as a dashed box without the label) |
| Settings.html | `/dashboard/settings` |
| Ack.html, AckDone.html | `/ack/[token]` before and after confirming (phone-first) |
| Legal.html | `/privacy` and `/terms` (layout only; keep the existing legal text) |
| NotFound.html | 404 |
| AdminToday.html | `/admin/today` (other admin pages: same shell and table style) |

## The idea

Ajrak, the block-printed cloth of Sindh, used loudly: big flat blocks of madder red, indigo, black and white, poster-style condensed headlines, thick black rules, and an original ajrak-style pattern band. Confident and warm, not a quiet tech product. Times and numbers are still set in mono: the product is "09:12, Mom replied".

## Colour tokens (rewrite `design/tokens.json` to these)

| Semantic token | Light | Dark | Use |
| --- | --- | --- | --- |
| `bg` | #FFFFFF | #0E0E0E | page |
| `bg-subtle` | #F4F4F4 | #1A1A1A | alternating sections, app background |
| `surface` | #FFFFFF | #161616 | blocks inside the app |
| `text` | #111111 | #FFFFFF | body and headings |
| `text-on-color` | #FFFFFF | #FFFFFF | text on red, indigo, black, green |
| `border-strong` | #111111 | #FFFFFF | the thick rules and block borders |
| `border` | #D9D9D9 | #333333 | thin row dividers only |
| `ink` | #111111 | #000000 | black blocks: nav, footer, dark buttons |
| `brand` (madder) | #B3261E | #B3261E | hero, primary CTA blocks, alerts, "Need help", 13:00/14:00 |
| `brand-dot` | #E0483B | #E0483B | the dot in the wordmark only |
| `indigo` | #1B2160 | #232A78 | secondary blocks: hero side panel, Family plan, trial bar |
| `ok` | #1E7A46 | #2E9A5C | Replied |
| `warn-bg` | #FFE3A8 | #FFE3A8 | Reminder sent, manual-mode banner (always with #111111 text) |
| `alert` | = `brand` | = `brand` | No reply, Need help |

Contrast is checked: white on #B3261E, #1B2160, #1E7A46 and #111111 all pass AA. Status is always icon + word + time, never colour alone.

## Type

- **Anton** (Google Fonts): all headings H1–H3 and plan names, UPPERCASE via CSS `text-transform` (the copy in messages stays in sentence case), line-height 0.95–1.0, weight 400.
  - Home H1 104px desktop / 52px mobile. Page H1 64–72px / 44px. Section H2 64px / 40px. Block titles 30–40px.
- **Public Sans**: body 18px (17px in the app, 16px on mobile), buttons 700.
- **IBM Plex Mono**: every time, date, price, count, phone number and step number. Tabular figures.
- **Urdu locale:** Anton has no Urdu. In `ur`, headings use Noto Nastaliq Urdu (no uppercase, line-height 1.8) and body uses Noto Nastaliq Urdu too; mono stays for Latin digits. Load Urdu fonts only in `ur`.
- Remove Schibsted Grotesk.

## Shape and components

- **Radius 0 everywhere.** Square corners on buttons, inputs, blocks, bubbles. Remove the radius tokens above 0 (keep `radius.none` = 0 and `radius.full` only for the status dots if any remain).
- **Borders:** blocks and inputs use `border-strong` at 3–4px. Row dividers 1–2px. No shadows, no gradients, no blur.
- **Buttons:** primary = `ink` background + white text, or `brand` on light sections; secondary = 3px `border-strong` outline. 700 weight, ≥ 48px tall. On red sections the primary button is black.
- **Inputs:** 3px `border-strong`, square, 14–16px padding; error = 3px `brand` border + "✕ message" in `brand` below.
- **Status block (dashboard):** a solid colour panel (ok green / warn-bg / alert red) with icon, the status word in Anton, the time in mono.
- **Week grid:** 7 cells in a 2px black-bordered grid, day / time / "✓ Replied"; today's cell indigo; a missed day is a solid red cell "✕ No reply".
- **Escalation strip:** 4 equal blocks: 09:00 black-grey, 11:00 indigo, 13:00 red, 14:00 white with red time.
- **Ajrak pattern band:** an original SVG pattern (rotated square, inner square, centre dot, corner dots) in black / red / indigo / white, as in the mockups. Build it once as `<AjrakBand variant="dark|indigo" height>` with an SVG `<pattern>`; colours come from tokens. Used: under the home hero, above the footer, the sign-in panel, the 404 and the ack pages. Never more than two per page. `aria-hidden`.
- **Wordmark:** "KHAIRYAT" in Anton + a `brand-dot` full stop. The English site never shows Urdu script.
- **Icons:** lucide-react, stroke 2.5–3, square caps. No emoji anywhere in the UI or chat previews.

## Layout

- Max width 1240px, 24px side padding. Sections 96px top/bottom desktop, 64px mobile.
- Home hero: 3/5 red block + 2/5 indigo panel (pattern on top, "Today" timeline below) side by side; stacked on mobile.
- Mobile first: every two-column layout stacks below 768px; the week grid scrolls horizontally in a box on phones; tables scroll in a box.
- Motion: none except hover/focus states and FAQ open/close. Respect `prefers-reduced-motion`.

## Language rules (owner's rule, strict)

- **Never mix languages on a page.** English pages say Mom / Dad (example parent names, chat previews, onboarding hints). The Urdu site uses امی / ابو and is fully Urdu. No Urdu wordmark or Urdu words on English pages.
- No emoji in chat previews or messages copy (drop 👍 ❤️ from content.md).

## Dark mode

Keep System / Light / Dark with the no-flash cookie script. Dark = near-black (#0E0E0E) page, white text and white thick borders; red, indigo and green blocks keep their colours. Every page gets snapshots in both themes.

## Hard bans (self-check before the PR; list pass/fail)

| Banned | Instead |
| --- | --- |
| Rounded corners | Radius 0 |
| Shadows, gradients, glows, blur | Flat blocks, thick black rules |
| Cream/beige backgrounds | White, #F4F4F4, or a solid brand block |
| Serif or italic headlines | Anton uppercase |
| Emoji | lucide icons, ✓ ✕ text marks |
| Mixed languages on one page | One language per page |
| Thin, grey, low-contrast "minimal" sections with lots of empty space | Solid colour blocks and thick rules; every section has a strong anchor |
| Stock photos, illustrated people, phone mockups | Chat preview, timeline, week grid, pattern |
| Scroll animations, marquees | Static |
| Buzzwords (seamless, unlock, empower, peace of mind, AI-powered) | Copy from content.md |

## New and changed copy (add to docs/content.md and messages; DRAFT, owner to review)

- Chat preview (en): "Good morning, Mom! How are you today? Tap a button below." · buttons "I'm fine" / "Need help" · parent reply "I'm fine" · "Thank you, Mom! We've let your children know." Remove the chat caption about languages. (ur: the same, fully in Urdu with امی.)
- Today timeline (en): "Check-in sent to Mom" · `Mom replied "I'm fine"`.
- Parent name hint: "What the message calls them, for example Mom or Dad."
- Waitlist lead: "We'll message you on WhatsApp when Khairyat opens."
- Pricing cards show yearly under monthly: "Rs 4,999/year (2 months free)" (USD: "$59/year (2 months free)").
- Dashboard missed hint: "If there's still no reply at {time}, you and your siblings get an alert."
- Ack page: eyebrow "Alert · Today {time}" · H1 "{name} hasn't replied today." · "Her check-in went out at {checkin} and a reminder at {reminder}." (use neutral wording if gender isn't known: "The check-in went out at …") · "Once you've spoken to her or someone has checked, confirm below. This stops the backup alert at {backup} and tells your siblings." · button "Checked, all good" · box "Not able to reach her? Khairyat is not an emergency service. In an emergency, call 1122 in Pakistan or your local emergency number."
- Ack done: H1 "Thanks. We've stopped the alerts." · "Today's alerts for {name} are closed. Your siblings can see you checked at {time}." · "The next check-in is tomorrow at {time}." · button "Open the dashboard".
- 404: "Page not found." · "This page doesn't exist or has moved." · "Back to the home page".
- Admin manual-mode check-in text (en): "Good morning, {name}! How are you today? Reply 1 if you're fine, or 2 if you need help." Alert text: "{name} hasn't replied to today's check-in. Please check on them. When you have, tap: {link}".
- Footer on app pages: "Khairyat is not an emergency or medical service. In an emergency, call 1122 in Pakistan or your local emergency number."
