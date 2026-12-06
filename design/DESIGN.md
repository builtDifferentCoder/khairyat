# Khairyat: Design Guide v4, "Good Morning"

Replaces v3 "Ajrak Bold" (rejected by the owner and Reddit users on 6 Dec 2026 as harsh and unpleasant). Approved: direction G.

**Source of truth:** `design/v4/mockups/Home-light.html` and `design/v4/mockups/Home-dark.html` (the home page in both themes). They are reference markup from a design tool (ignore `<x-dc>`, `support.js`); read them for exact values and rebuild with our components and tokens. Only the home page was drawn. For every other page keep its current structure and content (see `design/v3/mockups/` for the layouts) and restyle it with the rules below so it looks like it belongs to the home page. Where this guide and the mockups disagree, this guide wins.

## Feel

Warm, friendly, optimistic: a sunny morning. Big rounded shapes, soft colour fields, chunky friendly type, one "pressable" primary button. Never cold, harsh or corporate. Never childish either: the buyers are adults worried about their parents.

## Colour tokens (rewrite design/tokens.json; semantic names, light + dark)

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `bg` | #FFFFFF | #1A1024 | page |
| `bg-warm` | #FFF3EC | #22142F | alternating warm bands (top corners 48px) |
| `surface` | #FFFFFF | #261634 | cards |
| `surface-soft` | #F6EEFB | #33204A | secondary buttons, chat bubbles, chips |
| `text` | #2B1640 | #FBF5FF | headings and body |
| `text-muted` | #5B4A6B | #CDBFDB | paragraphs |
| `text-subtle` | #76668A | #A99BB8 | small print (passes 4.5:1) |
| `border` | #EFE7F4 | #3A2752 | card outlines, dividers |
| `coral` | #FF6A3D | #FF6A3D | primary buttons, Family card, highlights. Text ON coral is always `on-bright` |
| `coral-press` | #D94E24 | #B8401C | the 6px "pressable" ledge under the primary button |
| `coral-text` | #E9562B | #FF7A52 | coral words in big headings only (≥ 40px) |
| `sun` | #FFC547 | #FFC547 | sun circle, logo, step 1 badge, 13:00, closing CTA block. Text ON sun is `on-bright` |
| `on-bright` | #2B1640 | #2B1640 | text on coral, sun and green (never white: white fails contrast) |
| `plum` | #2B1640 | #2E1B42 | dark feature blocks (escalation block, notification card) with white text |
| `plum-raised` | #3A2252 | #432863 | rows inside the plum block |
| `ok` | #3CCB7F | #3CCB7F | ticks, step 3 badge (text on it = `on-bright`) |
| `ok-soft` / `ok-text` | #E8F7EE / #1B7A4A | #173A28 / #7BE3A8 | "I'm fine", Replied status |
| `alert-soft` / `alert-text` | #FFECE6 / #C2401A | #3D1F18 / #FF9C80 | "Need help", No reply |
| `warn-soft` / `warn-text` | #FFF3D1 / #8A5A00 | #3A2A0E / #FFD27A | Reminder sent |

Dark mode: plum-black page, dark purple cards; coral, sun and green stay bright so it still feels warm. The sun behind the hero phone stays in dark mode.

## Type

- **Nunito** 800/900 for headings, plan names, big numbers and times (tabular-nums). Home H1 74px desktop / 44px mobile, H2 52px / 34px, card titles 22–25px. Letter-spacing -1px to -1.5px on big headings only.
- **Nunito Sans** 400/600/700 for body (17–20px desktop, 16px mobile) and buttons (700).
- Urdu locale: Noto Nastaliq Urdu for headings and body, loaded only in `ur`; no negative letter-spacing; digits stay Latin.
- Remove Anton, Public Sans and IBM Plex Mono (keep a mono only if a test needs it; times now use Nunito with tabular figures).

## Shape

- Radius: buttons 16–18px, inputs 14px, chips/badges 12–20px, cards 32px, big blocks 40px, warm bands 48px top corners, chat bubbles 18px with one 6px corner. Phone mockup 40px with a 10px plum frame.
- Shadows: only the primary button ledge (`0 6px 0 coral-press`) and the floating notification card in the hero. No other shadows, no gradients, no glassmorphism.
- Logo: lowercase "khairyat" in Nunito 900 with a small sun (sun circle with a coral inner shadow), as in the mockup.

## Components

- **Primary button:** coral, `on-bright` text, 700, 18px radius, pressable ledge; pressed state moves down 4px and shrinks the ledge. **Secondary:** `surface-soft` fill. Both ≥ 48px tall.
- **Inputs:** 2px `border`, 14px radius, `surface` fill, focus ring 3px coral. Errors: `alert-text` message with an icon, `alert-soft` field background.
- **Status pills / blocks** (dashboard, admin): soft tinted background + icon + word + time, e.g. ok-soft with "✓ Replied 09:12". Never colour alone.
- **Week grid:** 7 rounded tiles (12px), green for replied, alert-soft for missed with "No reply", warn-soft for reminded; day label above, time inside.
- **Step badges:** 60px rounded squares in sun / coral / ok with the number in Nunito 900.
- **Escalation:** plum block (40px radius) with 4 rows: 09:00 and 11:00 on plum-raised, 13:00 on sun, 14:00 on coral (all row text readable, `on-bright` on sun/coral).
- **Chat preview:** the phone frame + bubbles from the mockup (English: Mom; Urdu: امی, fully Urdu). No emoji.
- **Cards:** `surface` with 3px `border` outline (Basic) or a solid colour fill (Family = coral).
- App pages (dashboard, settings, onboarding, login, ack, admin, legal, 404): white/`bg` page, `bg-warm` header band with rounded bottom, content in 32px-radius cards, the same buttons and pills. Sign-in: split layout with the sun + phone illustration on one side. 404 and ack confirmation: big sun circle illustration.
- Icons: lucide-react, 2.5px stroke, round caps. No emoji anywhere.

## Layout

Max width 1180px, 24px gutters, sections 96px tall padding (64px on mobile). Hero: text left, sun + phone + floating "Mom is fine" card right; stacks on mobile with the illustration below the buttons. Every two-column layout stacks under 768px.

## Language rule (strict)

Never mix languages on a page. English: Mom/Dad. Urdu pages fully Urdu. No emoji in copy.

## Hard bans

Gradients, glows, blur; shadows other than the two named above; white text on coral, sun or green; cold greys or pure black pages; thick black borders and uppercase poster headlines (that was v3); serif or italic headings; emoji; mixed languages; stock photos or illustrated people; scroll animations; buzzwords. List each as pass/fail in the PR.
