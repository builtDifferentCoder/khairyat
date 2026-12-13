# Khairyat: Design Guide v5 (style: Good Morning)

> **Name: the product is called Khairyat, at https://khairyat.com. Do not rename anything. "Still alive?" is only the question the app asks every day (notification text and the Today screen), never the product, app, logo, page title or package name. Use "Khairyat" everywhere a name appears: logo, app name in the PWA manifest, page titles, emails ("Khairyat <hello@khairyat.com>"), push notification title.**

Approved by the owner on 12 Dec 2026. Replaces every earlier design guide.

## Sources of truth

- `mockups/A1Welcome.html` … `mockups/A10Alert.html`: the 10 app screens at phone size (390×844). Match them closely: layout, sizes, colours, radii, copy.
- `mockups/StyleRef-website-light.html` / `-dark.html`: the **visual style** for the public website in light and dark mode. **Its content is outdated** (it talks about checking on parents). Use only its look: hero with sun + phone, warm bands, step cards, plum escalation block, coral buttons, yellow closing block. Write the content from "Website" below.
- The mockups are reference markup from a design tool. Ignore `<x-dc>`, `<helmet>`, `support.js` and the `.dc.html` links; rebuild with real components and tokens.

## Product in one line

Free daily check-in for people who live alone. Every day Khairyat asks "Still alive?" by push notification. One tap on "Yep" checks you in. Miss your deadline and the people you picked get a heads-up. No parents, no families, no payments, no WhatsApp (for now). Supported by donations.

## Feel

Warm, friendly, a little cheeky, kind underneath. A sunny morning. Big rounded shapes, soft colour fields, chunky friendly type, one pressable primary button. Never cold, never corporate, never morbid (no "dead", skulls, coffins).

## Colour tokens (semantic; light + dark)

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `bg` | #FFFFFF | #1A1024 | page |
| `bg-warm` | #FFF3EC | #22142F | warm screens and bands |
| `surface` | #FFFFFF | #261634 | cards |
| `surface-soft` | #F6EEFB | #33204A | secondary buttons, chips, empty tiles |
| `text` | #2B1640 | #FBF5FF | headings, body |
| `text-muted` | #5B4A6B | #CDBFDB | paragraphs |
| `text-subtle` | #76668A | #A99BB8 | small print (passes 4.5:1) |
| `border` | #EFE7F4 | #3A2752 | card outlines, dividers |
| `coral` | #FF6A3D | #FF6A3D | primary buttons, the Yep button. Text on coral = `on-bright` |
| `coral-press` | #D94E24 | #B8401C | the ledge under primary buttons |
| `coral-text` | #E9562B | #FF7A52 | active tab, coral words in headings ≥ 32px |
| `sun` | #FFC547 | #FFC547 | sun illustrations, monogram dot, donate button. Text on sun = `on-bright` |
| `on-bright` | #2B1640 | #2B1640 | text on coral, sun, ok. Never white on these. |
| `plum` | #2B1640 | #2E1B42 | dark cards (donate card, lock screen preview) with white text |
| `ok` / `ok-soft` / `ok-text` | #3CCB7F / #E8F7EE / #1B7A4A | #3CCB7F / #173A28 / #7BE3A8 | checked in, accepted, streak |
| `alert-soft` / `alert-text` | #FFECE6 / #C2401A | #3D1F18 / #FF9C80 | missed check-in, destructive links |
| `warn-soft` / `warn-text` | #FFF3D1 / #8A5A00 | #3A2A0E / #FFD27A | pending invites, reminder sent |

## Type

- **Nunito** 800/900: headings, the Yep button, times, numbers (tabular-nums).
- **Nunito Sans** 400/600/700: body and buttons.
- App: H1 32–46px, body 16–17px, small 13–14px. Website: H1 74px desktop / 42px mobile, H2 52px / 34px.
- English only for now. Keep next-intl and the messages files so languages can come back later.

## Shape and effects

- Radii: buttons 18px, inputs 14px, chips 999px, cards 22–24px, big blocks 32–40px, the Yep button a full circle.
- Shadows: only (1) the primary/Yep ledge `0 6px 0 coral-press` (10px on the Yep button) and (2) floating preview cards on the website hero and welcome screen. No other shadows. No gradients, glows, blur or glass.
- Icons: lucide-react, 2.2–2.5px stroke, round caps. No emoji anywhere.

## Logo

- The live header and sidebar use the inline k monogram from `design/khairyat-brand/logo/khairyat-icon.svg` beside lowercase `khairyat` set as real text in Outfit 800, loaded with `next/font`. Match the spacing and proportions of `khairyat-logo-wordmark-plum.png`. The compact sidebar shows the monogram alone.
- In light mode the word and square are plum `#2B1640` and the k is white. In dark mode the word and square are white and the k is plum. The yellow dot stays `#FFC547` in both modes.
- Serve the 32px PNG and SVG as favicons and the 180px PNG as the Apple touch icon. The install manifest uses 192px and 512px icons and a padded 512px maskable icon. Push uses the 192px icon and a white k on a transparent Android badge.
- Use `link-preview-og-1200x630.png` for Open Graph and Twitter previews, with alt text "Khairyat: Still alive? Prove it. Once a day." Use `https://khairyat.com/brand/khairyat-logo-wordmark-plum.png` in app email headers.

## App layout (signed in)

- Phone-first. Bottom tab bar on phones: **Today**, **My people**, **Settings** (active = `coral-text`, `aria-current="page"`). From 768px up, the same three items move to a left sidebar or a top bar, and content sits in a centred column (max 560px) so it never looks like a stretched phone.
- Screens: Today (before / after check-in / paused / missed), My people, Add someone, Settings, plus onboarding (Welcome → Sign in → Timezone and times → Notifications → First person).

## Website (public, signed out)

Use the StyleRef look with this content:
1. Hero: H1 "Live alone? Someone should know you're okay." Sub: "Every day we ask "Still alive?" One tap says yes. Miss it, and your people get a heads-up." Buttons: "Get started, it's free" / "See how it works". Visual: sun + phone showing the Today screen + floating notification card "Still alive? Tap to let your people know."
2. How it works (3 step cards): Pick your time / Tap "Yep" each day / Miss it, and your people hear from us.
3. Who it's for: students abroad, people who moved for work, solo travellers, anyone living alone.
4. The timeline block (plum): 09:00 "Still alive?" → 10:15 reminder → 11:00 your people get a heads-up → "I've reached him" stops the rest.
5. "Free. Actually free." block: no ads, no fees, no selling data; runs on donations; donate button (hidden if no donate URL is set).
6. FAQ (short): Is it really free? Is it an emergency service? (No.) What if I'm on holiday? (Pause.) What do my people get? Can I delete everything? (Yes.)
7. Closing yellow block: "Tomorrow at 09:00, we'll ask." + Get started.
8. Footer: Privacy, Terms, hello@khairyat.com, "Khairyat is not an emergency service."

## Copy rules

Short, plain, warm, slightly cheeky. Times always shown in the reader's timezone with the zone visible where it could be confusing ("11:00 London time"). The safety line appears on the alert page, settings and footer: "Khairyat is not an emergency service. If you're in danger, call your local emergency number."
