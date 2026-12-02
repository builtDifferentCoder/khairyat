# Khairyat — Design Guide v2: "Indigo & Madder"

`design/tokens.json` holds the values; this guide says how to use them. There are no image mockups: **this guide + the tokens are the design.** If something isn't covered here, choose the plainer option and flag it in the report.

## Why v1 failed

v1 (cream background, giant serif headline, rounded phone card, warm accent) was the exact default that AI tools generate in 2026. Press coverage and designers describe it as the "AI look": beige/cream backgrounds, big italic serif headlines, spaced-out subheadings, rounded cards and soft glows. The usual "make it less AI" fix (cream + terracotta, or black + neon green) is just the second default. We avoid both by grounding the brand in something real instead of a trend.

## The idea

**Ajrak, the block-printed cloth of Sindh, and the clock.**

- **Colour comes from ajrak:** indigo, madder red, black and white. It's a deliberately limited palette with meaning, recognisable to our diaspora audience and still distinctive to anyone else.
- **Structure comes from time.** The product is a moment every morning ("09:12, Ammi replied"), so times, days and timelines are the main visual material. The page should feel like a calm, precise instrument: a well-made timetable, not a startup brochure.
- **The tone is quiet confidence.** It's a utility your family relies on. Clear and specific, never cute.

## Hard bans (the agent self-checks these before every PR)

| Banned | Use instead |
| --- | --- |
| Cream, beige or parchment backgrounds | `bg` = pure white / indigo-black |
| Serif display headlines, italic headlines, highlighted words in headlines | Schibsted Grotesk Bold, sentence case, max 48px |
| Positive letter-spacing, ALL-CAPS eyebrow labels, "pill" eyebrows above headlines | Mono section numbers in normal case: `01  How it works` |
| Gradients anywhere, glows, blur, glassmorphism | Flat colour, hairline borders |
| Drop shadows on cards | A 1px `border` |
| Radius above 8px (except chat bubbles and dots) | `radius.sm` / `radius.md` |
| A row of 3 identical icon cards | A timeline, table, list or numbered steps |
| Emoji as UI icons | Lucide icons, 1.5px stroke (emoji only *inside* chat bubbles) |
| A phone mockup as the hero visual | The "Today" timeline (below) |
| Scroll-triggered fade/slide-up animations, marquees, tickers | Static. Motion only on interaction + one hero moment |
| Centred body text longer than 1 line | Left-aligned, on the grid |
| Stock photos, illustrated people, 3D blobs | Product truth: timeline, chat, week grid |
| Words: seamless, revolutionize, unlock, empower, reimagined, AI-powered, peace of mind | The copy in `docs/content.md` |

## Colour use (semantic tokens only)

- About 90% of the page is `bg`, `text` and `border`. Indigo (`primary`) is for actions and the logo. Madder (`accent`) is rare: the logo dot, the "Need help" state, and at most one highlight per section.
- Status is always a dot + a word + a time, e.g. `● Replied 09:12`. Colour alone never carries meaning.
- `bg-subtle` bands alternate sections. Never more than two bands in a row.

## Night mode

- Three options: **System** (default) / **Light** / **Dark**, in a small menu in the nav (a sun/moon icon) and in the footer.
- Implementation: `data-theme` on `<html>`, set before first paint (an inline script reading a cookie) so the page never flashes. "System" follows `prefers-color-scheme`.
- Dark mode is **indigo-black (#0B1020), not grey or pure black.** Surfaces get lighter as they rise (`surface` → `surface-raised`). Borders are lighter than the background. Primary and accent shift to their lighter dark values automatically through tokens. No component may contain `dark:` overrides with raw colours; only token swaps.
- Test every page in both themes (visual snapshots × 2).

## Typography

- One family, **Schibsted Grotesk**, for everything; hierarchy comes from size and weight. H1 48px/700 on desktop and 34px on mobile, with `tracking.heading`. Body 18px/400 on desktop, 16px on mobile.
- **IBM Plex Mono** for anything measured: times (09:12), days (Mon), prices (Rs 499), counts (7/7), step numbers (01). Tabular figures.
- Headlines are a maximum of 2 lines on desktop. If one wraps to 3, the copy is too long or the size is too big.
- Script fonts (Nastaliq, Devanagari, Naskh) load only for their own locale.

## Layout

- 12-column grid, 1200px max width, generous whitespace (`space.28` between sections on desktop).
- Asymmetric, left-anchored layouts. Content usually spans columns 1–7 with supporting material in 8–12; avoid centred hero stacks.
- Sections are separated by a full-width 1px `border` line with the mono section number sitting on it, not by cards.

## Signature components

1. **Today timeline (hero visual):** a full-width horizontal axis from 06:00 to 18:00 with mono hour labels. Markers: `09:00 Check-in sent` (hollow dot) and `09:12 Ammi replied "I'm fine"` (filled `ok` dot). A 2px `primary` vertical "now" line. On load, the 09:12 marker appears once (200ms fade, disabled with reduced motion). On mobile the axis becomes vertical.
2. **Week grid:** 7 columns (Mon–Sun, mono); each cell shows a status dot and a mono time, with a "7/7 replied" summary on the right. Bordered table style, `radius.none`.
3. **Escalation timeline:** a vertical list with times in a mono left column (09:00, 11:00, 13:00, 14:00) and plain-English events on the right; the line segment turns `warn` and then `alert`.
4. **Chat preview:** a simple chat panel (not a phone frame) on a `surface` card with a hairline border, using `chat-in` / `chat-out` bubbles. Its language follows the site's locale (English on the English site). It appears in "How it works", not the hero.
5. **Pricing:** a two-column comparison **table** (Basic | Family) with rows for each feature and mono prices, a PKR/USD segmented control above it, and the Family column marked by a 2px `primary` top border, not a "Most popular" pill.
6. **Logo:** the wordmark "khairyat" in Schibsted Grotesk Bold, lowercase, `primary`, with a small madder dot replacing the dot of the i (built as SVG). No icon or emoji.
7. **Ajrak band:** one original, simple geometric repeat (a star-in-square jaal grid drawn as SVG with hairline strokes in `border`/`primary` at low contrast), used ONCE as a 24px-tall band above the footer. It must be original geometry; don't trace real ajrak blocks.

## Components

| Component | Spec |
| --- | --- |
| Button primary | 44px tall, 0 20px padding, `radius.sm`, `primary` bg, `on-primary` text 16/600, hover `primary-hover` |
| Button secondary | Same size, transparent, 1px `border-strong`, `text` |
| Text link | `primary`, underline offset 3px, underline always visible in body copy |
| Input / Select | 44px, `radius.sm`, `surface`, 1px `border-strong`; focus = 2px `primary` outline + 2px offset |
| Card | `surface`, 1px `border`, `radius.md`, 24px padding, no shadow |
| Segmented control | Mono labels; selected = `primary-soft` bg + `primary` text; `radius.sm` |
| Status | 8px dot + label + mono time |
| Accordion (FAQ) | Hairline dividers, +/– icon on the right, no boxes |
| Nav | 64px, logo left; links (How it works, Pricing, FAQ); right side: language menu (globe icon + current code, e.g. EN), theme menu (sun/moon), primary button "Join the waitlist" |

## Dashboard (signed-in pages)

The dashboard is the same calm instrument as the landing page, for someone who checks it in ten seconds on a phone. It uses **only existing tokens and components**; every Hard ban applies. No new colours, no shadows, no cards with depth: structure comes from hairlines, mono times and the status dot.

### Shared frame

- **App header** (64px, `border-b border-border`, `bg`): logo at the start (links to /dashboard); at the end: text links *Dashboard* and *Settings* (current page = `text` + `aria-current="page"` + underline in `primary`; others `text-muted`), then the language menu and the theme menu. No marketing links, no waitlist button.
- **Main column:** `Container`, single left-anchored column. Forms are max `textWidth` (600px); dashboard blocks use the full `maxWidth`. Top padding `space.12` on mobile, `space.20` on desktop.
- **Page title:** H1 at `text-3xl` (34px) on every screen size; the dashboard is a tool, not a hero. Under it, one muted line (e.g. the trial line), counts in mono.
- **Footer:** the regular site footer without the Ajrak band (the band is used once, on public pages). It keeps "Khairyat is not an emergency or medical service."

### /login

- Single column, max 600px, top-aligned (not vertically centred). H1 and one muted lead line.
- **"Continue with Google"** comes first: a *secondary* button, full column width on mobile, natural width from `md`. Text only: Lucide has no Google mark and we don't add brand icons.
- Then a hairline divider with the word "or" sitting on it (`text-sm text-text-muted`, the same "label on a line" pattern as the section numbers).
- **Email form:** one `FormField` ("Email") and the primary button "Email me a sign-in link".
- **States:** *idle* → *sending* (button disabled) → *sent*: the form is replaced by a bordered block (`border border-border`, `radius.md`, `surface`, 24px padding) with a `MailCheck` icon in `ok`, the heading "Check your inbox", the address in mono and a secondary "Use a different email" button. *Error*: a `role="alert"` line with a 2px `alert` start border and a `CircleAlert` icon (as in the waitlist form). An expired or broken link from /auth/callback lands on /login showing the same alert line.
- Small print under the form (`text-sm text-text-muted`) links to Terms and Privacy.

### Onboarding (on /dashboard until the first parent has a contact)

- **Step indicator:** an ordered list of three mono-numbered steps: `01 Plan`, `02 Your parent`, `03 Contacts`, on a `border-b` rule. Current step: `text`, semibold, `aria-current="step"`. Done steps: a `Check` icon in `ok` before the number (never colour alone). Later steps: `text-subtle`. No progress bar, no pills.
- **Step 1, plan:** a radio group drawn as the Pricing table's two-column comparison: each option is a bordered `label` cell holding a native radio, the plan name, the monthly price in mono (in the account's currency), parents covered and alert contacts. The selected cell gets the 2px `primary` top border and a `primary-soft` background; others stay `surface`. Under it: "7 days free. Nothing is charged now." in `text-muted`.
- **Step 2, your parent:** a plain form column: name, WhatsApp number (`dir="ltr"`, hint about the country code), message language (radio group styled like the segmented control: English / اردو), timezone (`Select`, default Asia/Karachi) and check-in time (`Input type="time"`, mono, default 09:00).
- **Step 3, contacts:** the contacts added so far as hairline rows (`divide-y divide-border`, `border-y`): mono order number, name, mono number; the last row is labelled "Backup contact". Under it the add-contact form (name, WhatsApp, email) with a secondary "Add contact" button; the primary "Finish" button needs at least one contact.
- One field per row, 24px between fields, left-aligned. Field errors use `FormField`'s error line (icon + text in `alert`). Plan-limit and save errors use the `role="alert"` line above the form.

### Dashboard home

- **Not-live notice** (until WhatsApp is connected): a block with a 2px `warn` start border, `ps-4`, an `Info` icon and two short lines of text. It sits right under the page title. Not a banner and not a filled coloured box.
- **One block per parent**, each starting with a full-width `border-t` hairline (the section rule). On desktop: the header across the top; then a 12-column row with Today in columns 1–7 and recent alerts in 8–12; then the week grid across the full width (it needs the room). On mobile everything stacks in that order.
  - **Header:** H2 (`text-2xl`) with the parent's name; a muted meta line with the check-in time in mono, the timezone and the language; the number in mono. A text link "Edit" goes to settings.
  - **Today:** the label "Today" (`text-sm text-text-muted`), then a `Status`: dot + word + mono time, e.g. `● Replied 09:12`. Mapping: replied_ok → `ok` "Replied"; reminded → `warn` "Reminder sent"; missed → `alert` "No reply, family alerted"; needs_help → `alert` "Needs help"; sent → `pending` (hollow dot) "Sent, waiting for a reply"; nothing yet → `pending` "Next check-in".
  - **Last 7 days:** the landing page **Week grid**, reused as one component (bordered, `radius.none`, `surface`): 7 cells, oldest to today, mono day name, status dot + a short word ("Replied", "No reply", "Waiting") + mono time; a day without a check-in shows a hollow dot and "No check-in". The summary at the end reads `5/7 replied` (mono). With no history: "No check-ins yet".
  - **Recent alerts:** an `h3` (`text-lg`) and up to 5 hairline rows: mono date and time, contact name, channel ("WhatsApp" / "Email") and a Status (`ok` "Checked" when acknowledged, `warn` "Not confirmed" otherwise). Empty: one muted line, "No alerts so far."
- Nothing on the dashboard animates. Times are always mono and tabular.

### Settings (/dashboard/settings)

- Page title, then sections in this order, each opening with a `border-t` hairline and an `h2` (`text-2xl`): **Your plan** (plan name, mono price, trial line; read-only until payments arrive), **one section per parent**, **Add a parent** (only when the plan allows another; otherwise one muted line about the limit), **Account** (signed-in email in mono and a secondary "Sign out" button), **Delete my account**.
- **Parent section:** the onboarding parent form plus three timings as number inputs in minutes, hint "Minutes after the check-in time", defaults 120 / 240 / 300. The server checks reminder < alert < backup; the error appears under the field that breaks the order. Primary "Save changes"; success is a `role="status"` line with a `CircleCheck` icon in `ok`.
- **Contacts:** hairline rows. Each row: mono order number, name, number, email, the "Backup contact" label on the last row, and icon buttons (Lucide `ArrowUp`, `ArrowDown`, `Pencil`, `Trash2`, 44×44px hit area, `aria-label` naming the contact). Editing opens the row's form inline; no modals. The add form sits under the list; at the plan limit it becomes a muted line saying so (and the server refuses anyway).
- **Delete my account:** heading in `text`, explanation in `text-muted`, an input asking for the account's email address, and a secondary button whose text and border use `alert`. The button is disabled until the typed email matches. This is the only red element on the page. No modal.

### States (every signed-in page)

| State | Treatment |
| --- | --- |
| Loading (streaming) | The static frame renders at once; the content area shows one muted line, "Loading…". No skeleton shimmer, no spinner. |
| Empty | One plain muted sentence saying what will appear and when. |
| Error | `role="alert"` line: 2px `alert` start border, `CircleAlert` icon, one plain sentence. |
| Success | `role="status"` line: `CircleCheck` icon in `ok` and a short sentence. |
| Disabled | 60% opacity and `cursor-not-allowed` (the Button default). |

## Languages in the UI

- **English is the default and only shows English.** Other languages appear only when the user picks them from the language menu (globe icon in the nav and footer). The choice is remembered in a cookie and the URL (`/ur`, `/hi`, …). We never auto-switch based on the browser or country.
- RTL locales (ur, ar) mirror the layout using CSS logical properties (`ms-`, `me-`, `ps-`, `pe-`, `start`, `end`). Mono times stay left-to-right inside RTL text.
- The menu only lists locales that are 100% translated (CI enforces this).

## Canva (optional, for social posts later)

Mirror the light semantic colours and the two fonts in a Canva Brand Kit. If a Canva design disagrees with this guide, this guide wins.
