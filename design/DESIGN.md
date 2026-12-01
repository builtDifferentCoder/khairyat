# Khairiyat — Design Guide

This guide is for both **Canva** (design) and **code** (build). The tokens live in `design/tokens.json`. If a design needs a value that isn't there, update the tokens first. Never eyeball a new colour or size.

## The feeling

It should feel like a phone call home at 9 in the morning: warm, calm and trustworthy. It should look like a well-made family product, not a tech startup or a hospital.

- Warm paper background, deep green, and a small touch of marigold (the morning sun).
- Plenty of white space and big, readable type. Many readers are 35–60 and read on a phone.
- Real, specific words (e.g. "Ammi replied at 9:12 am") instead of vague claims.

## What makes it look like generic "AI slop" (banned)

- Purple or blue gradients, gradient text, glowing blobs, or glassmorphism.
- Using Inter, Poppins or Montserrat as the brand font.
- Emoji as icons. A grid of 3 identical feature cards with emoji on top.
- Phrases like "Revolutionize", "Seamless", "Peace of mind, reimagined", "Unlock", "Empower" or "AI-powered".
- Stock photos of smiling seniors with headsets, or doctors.
- Drop shadows on everything. There is ONE shadow token; use it only on cards and the phone mockup.
- Centre-aligned paragraphs longer than 2 lines.
- Hero sections with a fake dashboard screenshot.

## Colour use

| Use | Token |
| --- | --- |
| Page background | `paper.50` |
| Alternate section | `paper.100` |
| Cards, inputs | `paper.0` + `line.200` border |
| Headings | `ink.900` |
| Body text | `ink.700` |
| Captions | `ink.500` |
| Primary button, links, logo | `green.700` (hover `green.800`), white text |
| Secondary button | transparent, `green.700` 1.5px border and text |
| Accent (sun icon, underline highlight, badge) | `marigold.500` / `marigold.100` |
| Check-in states | `status.ok` / `status.warn` / `status.alert` |

Roughly: 80% paper and ink, 15% green, 5% marigold.

## Typography

- **Headings:** Fraunces 500–600, `lineHeight.tight`. H1 is 56px on desktop and 32px on mobile.
- **Body:** Hanken Grotesk 400, 18px on desktop and 16px on mobile, `lineHeight.normal`.
- **Urdu:** Noto Nastaliq Urdu, `lineHeight.urdu`, always `dir="rtl"`. Use Urdu for the sample WhatsApp messages and one line in the hero. Don't put the whole site in Urdu (that's v2).
- Keep paragraphs to 640px wide at most.

## Imagery and icons

- **Hero visual:** a phone showing the real WhatsApp check-in: the parent's message in Urdu, an "I'm fine 👍" reply bubble, and a timestamp. This is the product, so show it honestly. Emoji are allowed *inside the WhatsApp mockup* because that is what users actually see.
- **Icons:** Lucide icon set, 1.5px stroke, `ink.700` or `green.700`. No filled, multicolour or emoji icons on the site itself.
- **Illustration (optional):** one simple marigold sun or rising-sun line motif. No people illustrations.
- **Photos:** only if real (your own family, with permission). Otherwise use none.

## Components

| Component | Spec |
| --- | --- |
| Button primary | Height 48px, padding 0 24px, `radius.md`, `green.700`, white text 16px/600 |
| Button secondary | Same size, transparent, 1.5px `green.700` border |
| Input | Height 48px, `radius.sm`, `paper.0`, 1px `line.300`; focus 2px `green.700` ring |
| Card | `paper.0`, 1px `line.200`, `radius.md`, padding 24px, `shadow.card` optional |
| Badge | `radius.pill`, 4px 12px padding, 14px/500, `marigold.100` bg + `ink.900` text |
| Pricing toggle | Segmented control: "Pakistan (PKR)" / "Outside Pakistan (USD)"; selected = `green.50` bg + `green.700` text |
| Status dot | 10px circle in `status.*` with a text label beside it (never colour alone) |
| Nav | 72px tall, logo left, links + primary button right; on mobile, logo + button only |

## Landing page layout (top to bottom)

1. **Nav:** Logo "Khairiyat" (Fraunces 600, `green.700`), links: How it works, Pricing, FAQ; button "Join the waitlist".
2. **Hero:** two columns on desktop. Left: H1, lead paragraph, primary button, small Urdu line. Right: phone mockup with the WhatsApp check-in.
3. **How it works:** 3 numbered steps in a horizontal row (with a connector line), not 3 identical cards.
4. **What you see:** a sample of the child's daily status (7 days of status dots + "Ammi replied 7/7 days").
5. **When there's no reply:** the escalation timeline (9:00 sent → 11:00 reminder → 1:00 you're alerted → 2:00 backup contact).
6. **Pricing:** PKR/USD toggle; Basic and Family cards; annual option; "7-day free trial".
7. **FAQ:** an accordion.
8. **Final call to action** in a `paper.100` band, then the footer (Privacy, Terms, contact email, "Not an emergency service" line).

## Design source

There are no image mockups. **This guide + `tokens.json` are the design.** The agent builds a `/dev/ui` page that shows every token and component; that page is the visual reference. Playwright visual snapshots lock the look so it can't drift.

## Canva (optional, for social posts and ads later)

1. **Brand Kit** (Canva Pro) or a "Khairiyat Styles" page (free):
   - Colours: add every hex from `tokens.json` and name them exactly as the tokens (`green.700`, etc.).
   - Fonts: Fraunces (headings), Hanken Grotesk (body), Noto Nastaliq Urdu. All three are free Google Fonts; upload them if Canva doesn't have them.
2. **Artboards:** Desktop 1440 × auto (custom size 1440 × 4000) and Mobile 390 × auto (390 × 3000). Use a 1120px centred content area on desktop and 20px side margins on mobile.
3. **Spacing:** use only 4/8/12/16/24/32/48/64/96 px gaps. Turn on Canva's rulers and guides.
4. **Text:** take all copy from `docs/content.md`; don't use placeholder lorem ipsum.
5. If a Canva design ever disagrees with this guide, this guide wins.
