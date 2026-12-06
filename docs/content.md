# Khairyat — Website Copy v3 (English = source language)

This file is the source for `messages/en.json`. Use it word for word; don't invent claims, numbers or testimonials. Missing copy → `TODO(copy)`. Other languages are translations of `en.json` (see "Translations" at the end).

## Meta

- Title: Khairyat — A daily WhatsApp check-in for parents who live alone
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
- Marker 1: 09:00 — Check-in sent to Mom
- Marker 2: 09:12 — Mom replied "I'm fine"
- Caption under the axis: This is all you see on a good day. One quiet line.

## 01 How it works

- Phone notification: Mom is fine. Replied at 09:12.

1. **Add your parent.** Their WhatsApp number, a time and a language. Two minutes.
2. **They tap one button.** Each morning they get a short message. One tap: "I'm fine."
3. **You get a green tick, or a heads-up.** If there's no reply, we remind them first, then alert you and your siblings.

### Chat preview (follows the site language; English shown here)

- Header: Khairyat
- Incoming, 09:00: Good morning, Mom! How are you today? Tap a button below.
- Buttons: I'm fine · Need help
- Outgoing (parent), 09:12: I'm fine
- Incoming, 09:12: Thank you, Mom! We've let your children know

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

- Heading: Less than a cup of tea a week.
- Segmented control: PKR · USD. Helper text: Prices depend on where you pay from, not where your parent lives.
- Plans: Basic | Family
- Rows:
  - Monthly: Rs 499 | Rs 899 (PKR) · $5.99 | $9.99 (USD)
  - Yearly (2 months free): Rs 4,999 | Rs 8,999 (PKR) · $59 | $99 (USD)
  - Parents covered: 1 | 2
  - Alert contacts: 2 | 5
  - Daily WhatsApp check-in: ✓ | ✓
  - WhatsApp and email alerts: ✓ | ✓
  - Weekly summary for siblings: — | ✓
  - Voice-note check-ins: — | ✓ (coming soon)
- Button on each plan: Join the waitlist
- Under the plans: 7-day free trial. Cancel anytime. In Pakistan, pay by card, JazzCash or Easypaisa.

## 05 Questions

- **Does my parent need a smartphone?** They need WhatsApp. If they can reply in a family group, they can use Khairyat.
- **Which languages?** Messages to parents in English and Urdu at launch, with Hindi and Punjabi next. This website is in English; use the language menu to switch.
- **Is this an emergency service?** No. Khairyat tells you when your parent hasn't replied. It doesn't contact emergency services or doctors. In an emergency, call 1122 in Pakistan or your local emergency number.
- **What if my parent forgets one morning?** They get a gentle reminder first. You're only alerted if they still haven't replied by the time you chose.
- **Can my siblings join?** Yes. On the Family plan, up to 5 people get alerts and see the weekly view.
- **What do you do with our data?** We store names, phone numbers and check-in replies, nothing more. We never sell data or send marketing to your parent.
- **Can I cancel?** Anytime, from your account. Messages stop the same day.

## Waitlist (section id: waitlist)

- Heading: Be first when we open.
- Lead: We'll message you on WhatsApp when Khairyat opens.
- Fields: Your name · Email · Your WhatsApp number · Where you live (Pakistan, UAE, Saudi Arabia, UK, USA, Canada, Other) · Your parent's city
- Button: Join the waitlist
- Success: You're on the list. We'll message you on WhatsApp when Khairyat opens.
- Error: Something went wrong. Please try again in a minute.

## Closing line

- Heading: Tomorrow at 09:00, know they're okay.
- Button: Join the waitlist

## Footer

- khairyat · Privacy · Terms · hello@khairyat.com
- Language menu · Appearance menu
- Line: Khairyat is not an emergency or medical service.
- © 2026 Khairyat

## Dashboard (DRAFT, owner to review)

Drafted for feature 06 in the same plain voice. Not yet approved. Mirrored in messages/en.json (and ur.json, needs review). Tags like <mono> only mark text set in IBM Plex Mono; {name} is filled in by the app.

### Sign in (/login)

- metaTitle: Sign in — Khairyat
- title: Sign in to Khairyat
- lead: Use your Google account, or get a sign-in link by email. There's no password to remember.
- google: Continue with Google
- or: or
- email: Email
- submit: Email me a sign-in link
- sent:
  - title: Check your inbox
  - body: We sent a sign-in link to <mono>{email}</mono>. Open it on this device. The link works once.
  - again: Use a different email
- deleted: Your account and everything in it have been deleted.
- errors:
  - email: Enter a valid email address.
  - send: We couldn't send the link. Please try again in a minute.
  - link: That sign-in link has expired or was already used. Ask for a new one below.
  - unavailable: Sign-in isn't available right now. Please try again later.
- smallPrint: By signing in you agree to our <terms>Terms</terms> and <privacy>Privacy Policy</privacy>.

### App header and shared

- nav: Account
- dashboard: Dashboard
- settings: Settings
- loading: Loading…
- error: Something went wrong. Please try again in a minute.

### Onboarding

- title: Let's set up the daily check-in
- lead: Three short steps. You can change everything later in Settings.
- steps:
  - label: Setup steps
  - plan: Plan
  - parent: Your parent
  - contacts: Contacts
  - done: Done
- plan:
  - title: Choose a plan
  - legend: Plan
  - perMonth: a month
  - parents: Parents covered: <mono>{count}</mono>
  - contacts: Alert contacts: <mono>{count}</mono>
  - trial: 7 days free. Nothing is charged now.
  - submit: Continue
- parent:
  - title: Who should we check on?
  - submit: Continue
- contacts:
  - title: Who should we alert?
  - lead: If your parent doesn't reply, we alert these people in this order. The last one is the backup contact: someone nearby, like a neighbour or a relative.
  - empty: No contacts yet. Add at least one.
  - finish: Finish

### Plan names

- basic: Basic
- family: Family

### Parent form

- name: Your parent's name
- nameHint: What the message calls them, for example Mom or Dad.
- whatsapp: Their WhatsApp number
- whatsappHint: Numbers without a country code are read as Pakistani. Otherwise start with + and the country code.
- language: Message language
- languages:
  - en: English
  - ur: Urdu
- timezone: Their timezone
- checkinTime: Check-in time
- checkinHint: In their timezone.
- reminder: Reminder after
- alert: Alert the family after
- backup: Alert the backup contact after
- minutesHint: Minutes after the check-in time.
- save: Save changes
- saved: Saved.

### Contact form

- name: Name
- whatsapp: WhatsApp number
- email: Email
- emailHint: Optional. Alerts go by WhatsApp, and by email if you add one.
- add: Add contact
- save: Save
- cancel: Cancel
- edit: Edit {name}
- remove: Remove {name}
- up: Move {name} up
- down: Move {name} down
- backup: Backup contact
- list: Alert contacts for {name}

### Form errors

- name: Enter a name.
- whatsapp: Enter a valid WhatsApp number.
- email: Enter a valid email address.
- language: Choose a language.
- timezone: Choose a timezone.
- time: Enter a time like 09:00.
- minutes: Enter a whole number of minutes from 15 to 720.
- reminderBeforeAlert: The reminder has to come before the family alert.
- alertBeforeBackup: The family alert has to come before the backup alert.
- plan: Choose a plan.
- limitParents: Your plan covers {max, plural, one {one parent} other {# parents}}.
- limitContacts: Your plan covers {max} alert contacts for each parent.
- noContacts: Add at least one contact first.
- notFound: We couldn't find that. Please reload the page.
- save: Something went wrong. Please try again in a minute.
- confirm: Type your email address exactly as shown.

### Dashboard home

- metaTitle: Dashboard — Khairyat
- title: Your family
- trial: Free trial until <mono>{date}</mono>
- notLive:
  - title: Check-ins haven't started yet.
  - body: They begin once our WhatsApp connection is live. Everything you set up here is saved.
- edit: Edit
- editLabel: Edit {name}
- meta: Check-in at <mono>{time}</mono> · {timezone} · {language}
- today: Today
- status:
  - replied_ok: Replied
  - needs_help: Needs help
  - missed: No reply, family alerted
  - reminded: Reminder sent
  - sent: Sent, waiting for a reply
  - scheduled: Next check-in
  - none: No check-in
- weekStatus (short words inside the week grid):
  - replied_ok: Replied
  - needs_help: Needs help
  - missed: No reply
  - reminded: Reminded
  - sent: Waiting
  - scheduled: Waiting
  - none: No check-in
- week:
  - title: Last 7 days
  - summary: {replied}/{total} replied
  - empty: No check-ins yet
- alerts:
  - title: Recent alerts
  - empty: No alerts so far.
  - whatsapp: WhatsApp
  - email: Email
  - checked: Checked
  - pending: Not confirmed

### Settings

- metaTitle: Settings — Khairyat
- title: Settings
- plan:
  - title: Your plan
  - line: {plan} plan, <mono>{price}</mono> a month
  - note: Nothing is charged yet.
- contactsTitle: Alert contacts
- contactsLimit: Your plan covers {max} alert contacts for each parent.
- addParent:
  - title: Add a parent
  - submit: Add parent
- account:
  - title: Account
  - signedInAs: Signed in as <mono>{email}</mono>
  - signOut: Sign out
- delete:
  - title: Delete my account
  - body: This deletes your account, your parents' and contacts' details and all check-in history, straight away. It can't be undone.
  - confirmLabel: Type your email address to confirm
  - submit: Delete my account

---

## Ajrak Bold changes (DRAFT, owner to review)

The Mom and Dad examples, chat preview, waitlist lead and pricing labels above are part of this draft.

- Yearly pricing labels: Rs 4,999/year (2 months free), Rs 8,999/year (2 months free), $59/year (2 months free), $99/year (2 months free).
- Setup: Back. What Mom will get at 09:00. Your daily check-in is set up. You can change your check-in and contacts any time in Settings. Open the dashboard.
- Dashboard reminder: If there's still no reply at {time}, you and your siblings get an alert.
- App footer: Khairyat is not an emergency or medical service. In an emergency, call 1122 in Pakistan or your local emergency number.
- Alert: Alert · Today {time}. {name} hasn't replied today. The check-in went out at {checkin}. A reminder was scheduled for {reminder}.
- Alert confirmation: Once you've spoken to them or someone has checked, confirm below. This stops the backup alert at {backup} and tells your siblings. Checked, all good.
- Alert safety note: Not able to reach them? Khairyat is not an emergency service. In an emergency, call 1122 in Pakistan or your local emergency number.
- Confirmation complete: Thanks. We've stopped the alerts. The alerts for {name} are closed. Your siblings can see you checked at {time}. The next check-in is tomorrow at {time}. Open the dashboard.
- Older or urgent alerts: {name} didn't reply to this check-in. {name} asked for help. Once you've spoken to them or someone has checked, confirm below to stop further alerts. The daily check-in is scheduled for {time}.
- 404: Page not found. This page doesn't exist or has moved. Back to the home page.
- Legal navigation: On this page.
- Manual check-in: Good morning, {name}! How are you today? Reply 1 if you're fine, or 2 if you need help.
- Manual family alert: {name} hasn't replied to today's check-in. Please check on them. When you have, tap: {link}
- Manual queue: {date} · {count} waiting. Waiting for a reply. Parent, Sent, Status, Record reply. This message is in {language}. Use Copy text or Open WhatsApp to see it.
- Admin status table heading: Count.

## Admin and monitoring

- Navigation: Admin, Overview, Today, Accounts, Waitlist.
- The brand links to the admin overview. The profile menu uses the existing account sign-out copy.
- Overview: Admin overview, Accounts, Active parents, Open alerts, Failed sends today, Recorded message cost this month, Today’s check-ins by status.
- Pilot banner: Manual mode. WhatsApp messages wait for you to send them. Record parent replies from Today.
- Today: To send. Actions: Copy text, Open WhatsApp, Mark sent. Replies: I’m fine, Need help, No reply.
- No-reply confirmation: No reply recorded. The normal reminder schedule is still active.
- Waitlist download: Export CSV.
- Error boundary action: Try again.

## Translations

- `messages/en.json` is the source. Every other locale (`ur`, then `hi`, `pa`, `ar`, …) is a full translation of it with the same keys.
- **Launch locales:** `en` (default) and `ur`. The agent translates `ur` and marks it `needsReview: true` in `i18n/locales.ts` until the owner confirms that a native speaker has checked it.
- Reference Urdu for the chat preview (draft; still needs a native speaker's review):
  - Incoming: صبح بخیر امی! آج آپ کیسی ہیں؟ نیچے کوئی ایک بٹن دبائیں۔
  - Buttons: میں ٹھیک ہوں · مدد چاہیے
  - Thank-you: شکریہ امی! ہم نے آپ کے بچوں کو بتا دیا ہے۔
- Times, prices and numbers stay in Latin digits in every locale.
