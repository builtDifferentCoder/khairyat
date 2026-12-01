# Khairiyat — Website Copy v2 (English = source language)

This file is the source for `messages/en.json`. Use it word for word; don't invent claims, numbers or testimonials. Missing copy → `TODO(copy)`. Other languages are translations of `en.json` (see "Translations" at the end).

## Meta

- Title: Khairiyat — A daily WhatsApp check-in for parents who live alone
- Description: Every morning your parent gets one WhatsApp message. One tap says they're fine. If they don't reply, you'll know within hours, not days.

## Nav

- Links: How it works · Pricing · FAQ
- Language menu label: Language. Theme menu label: Appearance; options: System, Light, Dark
- Button: Join the waitlist

## Hero

- H1: Know your parents are okay, every morning.
- Lead: Your parent gets one WhatsApp message a day. One tap says they're fine. If they don't reply, you'll know within hours, not days.
- Primary button: Join the waitlist
- Secondary link: See how it works
- Small print under the buttons: 7 days free. Nothing for your parent to install.

### Today timeline (hero visual)

- Axis label: Today
- Marker 1: 09:00 — Check-in sent to Ammi
- Marker 2: 09:12 — Ammi replied "I'm fine"
- Caption under the axis: This is all you see on a good day. One quiet line.

## 01 How it works

1. **Add your parent.** Their WhatsApp number, a time and a language. Two minutes.
2. **They tap one button.** Each morning they get a short message. One tap: "I'm fine."
3. **You get a green tick, or a heads-up.** If there's no reply, we remind them first, then alert you and your siblings.

### Chat preview (follows the site language; English shown here)

- Header: Khairiyat
- Incoming, 09:00: Assalam o Alaikum Ammi! How are you today? Tap a button below.
- Buttons: I'm fine 👍 · Need help
- Outgoing (parent), 09:12: I'm fine 👍
- Incoming, 09:12: Thank you Ammi! We've let your children know ❤️
- Caption: Your parent chooses their language: English, Urdu, and more coming.

## 02 Your week at a glance

- Heading: One look tells you how the week went.
- Week grid: Mon 09:04 · Tue 09:12 · Wed 09:30 · Thu 09:07 · Fri 10:15 · Sat 09:02 · Sun 09:20, all "Replied"
- Summary: 7/7 replied
- Caption: Your brothers and sisters see the same view.

## 03 When there's no reply

- Heading: Silence doesn't go unnoticed.
- 09:00 — Check-in sent
- 11:00 — No reply. A gentle reminder goes to your parent.
- 13:00 — Still nothing. You and your siblings get a WhatsApp alert and an email.
- 14:00 — No one has confirmed. Your backup contact, a neighbour or relative nearby, is alerted.
- Note: If your parent taps "Need help", everyone is alerted at once.
- Small print: You choose every one of these times.

## 04 Pricing

- Heading: Less than a cup of chai a week.
- Segmented control: PKR · USD. Helper text: Prices depend on where you pay from, not where your parent lives.
- Table columns: Basic | Family
- Rows:
  - Monthly: Rs 499 | Rs 899 (PKR) · $5.99 | $9.99 (USD)
  - Yearly (2 months free): Rs 4,999 | Rs 8,999 (PKR) · $59 | $99 (USD)
  - Parents covered: 1 | 2
  - Alert contacts: 2 | 5
  - Daily WhatsApp check-in: ✓ | ✓
  - WhatsApp and email alerts: ✓ | ✓
  - Weekly summary for siblings: — | ✓
  - Voice-note check-ins: — | ✓ (coming soon)
- Button under each column: Join the waitlist
- Under the table: 7-day free trial. Cancel anytime. In Pakistan, pay by card, JazzCash or Easypaisa.

## 05 Questions

- **Does my parent need a smartphone?** They need WhatsApp. If they can reply in a family group, they can use Khairiyat.
- **Which languages?** Messages to parents in English and Urdu at launch, with Hindi and Punjabi next. This website is in English; use the language menu to switch.
- **Is this an emergency service?** No. Khairiyat tells you when your parent hasn't replied. It doesn't contact emergency services or doctors. In an emergency, call 1122 in Pakistan or your local emergency number.
- **What if my parent forgets one morning?** They get a gentle reminder first. You're only alerted if they still haven't replied by the time you chose.
- **Can my siblings join?** Yes. On the Family plan, up to 5 people get alerts and see the weekly view.
- **What do you do with our data?** We store names, phone numbers and check-in replies, nothing more. We never sell data or send marketing to your parent.
- **Can I cancel?** Anytime, from your account. Messages stop the same day.

## Waitlist (section id: waitlist)

- Heading: Be first when we open.
- Fields: Your name · Email · Your WhatsApp number · Where you live (Pakistan, UAE, Saudi Arabia, UK, USA, Canada, Other) · Your parent's city
- Button: Join the waitlist
- Success: You're on the list. We'll message you on WhatsApp when Khairiyat opens.
- Error: Something went wrong. Please try again in a minute.

## Closing line

- Heading: Tomorrow at 09:00, know they're okay.
- Button: Join the waitlist

## Footer

- khairiyat · Privacy · Terms · hello@khairiyat.com `TODO(copy): confirm email`
- Language menu · Appearance menu
- Line: Khairiyat is not an emergency or medical service.
- © 2026 Khairiyat

---

## Translations

- `messages/en.json` is the source. Every other locale (`ur`, then `hi`, `pa`, `ar`, …) is a full translation of it with the same keys.
- **Launch locales:** `en` (default) and `ur`. The agent translates `ur` and marks it `needsReview: true` in `i18n/locales.ts` until the owner confirms that a native speaker has checked it.
- Reference Urdu for the chat preview (draft; still needs a native speaker's review):
  - Incoming: السلام علیکم امی! آج آپ کیسی ہیں؟ نیچے بٹن دبا کر بتا دیں۔
  - Buttons: میں ٹھیک ہوں 👍 · مدد چاہیے
  - Thank-you: شکریہ امی! آپ کے بچوں کو بتا دیا ہے ❤️
- Times, prices and numbers stay in Latin digits in every locale.
