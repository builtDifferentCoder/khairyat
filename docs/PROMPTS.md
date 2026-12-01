# Build plan for Claude Code

## One-time setup (owner, ~10 minutes)

1. Unzip this package into your repo folder so `CLAUDE.md` and `.claude/` sit at the root, then open the folder in Claude Desktop's **Code** tab.
2. Paste the **Kickoff prompt** below. The agent checks Node, git and the GitHub CLI and tells you if anything is missing. Usually you only need to run `gh auth login` once, when it asks.
3. Optional, for preview links: at vercel.com, click **Add New → Project → Import** your GitHub repo and leave the defaults. After that, every branch the agent pushes gets its own preview link.

## Kickoff prompt (paste this once)

```
Read CLAUDE.md, design/tokens.json, design/DESIGN.md, docs/content.md, docs/SPEC.md and docs/PROMPTS.md fully before doing anything.

First, check my machine: node >= 20, npm, git, the GitHub CLI (gh) logged in, and that this folder is a git repo with an "origin" remote on GitHub. If anything is missing, stop and tell me the exact commands to run. If the repo is empty, make an initial commit on main containing these handoff files and push it.

Then build features 00 to 05 from the Feature list in docs/PROMPTS.md, in order, fully autonomously. For each feature, follow the Git workflow, Testing rules and Definition of done in CLAUDE.md: a separate branch, tests, all checks green locally, push, open a PR, wait for CI to pass, then merge and move on. After each feature, post the Feature report to me in plain English and continue to the next feature without waiting, unless a "When to stop and ask" rule applies.

At the end, give me one summary: what's live, the links, and the full "Needs you" list.
```

## Redesign prompt (v2: run this if the v1 landing page is already built)

```
The current site design is rejected: it's the generic "AI look" (cream background, big serif headline, rounded phone card). I've replaced design/tokens.json, design/DESIGN.md, docs/content.md and updated CLAUDE.md. Read all four fully, especially "Why v1 failed" and "Hard bans" in DESIGN.md.

Work on a new branch feat/redesign-v2 from main, following the Git workflow in CLAUDE.md. Do this in order, committing after each step:
1. Tokens: rewrite scripts/build-tokens.ts for the new structure (primitives + semantic light/dark), regenerate tokens.css, and remap @theme to semantic tokens only. Remove Fraunces and Hanken Grotesk; add Schibsted Grotesk + IBM Plex Mono.
2. Theme: system/light/dark with a cookie and a no-flash inline script, plus the Appearance menu in the nav and footer.
3. i18n: next-intl with localePrefix 'as-needed', src/i18n/locales.ts, messages/en.json built from docs/content.md, messages/ur.json translated (needsReview: true), the language menu (globe), the i18n:check script in CI, the no-hardcoded-strings lint rule and the logical-properties lint rule. English stays the default; never auto-switch.
4. Components: rebuild src/components/ui to the new Components table, and update /dev/ui to show every component in light AND dark.
5. Landing page: rebuild every section to DESIGN.md "Signature components" and the new content.md (Today timeline as the hero visual; chat preview in How it works, following the locale; week grid; escalation timeline; pricing table; hairline FAQ; logo SVG with the madder dot; one original ajrak band above the footer). Delete leftover v1 components.
6. Tests: update unit tests and e2e; add theme-toggle and language-switch e2e tests (EN default at /, /ur renders RTL with the Nastaliq font, choice persists after reload); visual snapshots at 390px and 1440px × light and dark × en and ur for the landing page; axe in both themes. Regenerate snapshots (this change is intentional) and say so in the report.
7. Before pushing, go through every row of the "Hard bans" table and list each one as pass or fail in the PR body. Fix any fail.
Then push, open the PR, wait for CI, merge when green, and post the Feature report with the preview link.
```

If the session gets cut off, start a new one with:

```
Read CLAUDE.md and docs/PROMPTS.md. Check git log and open PRs to see which features are done, then continue from the next unfinished feature using the same workflow.
```

---

## Feature list

### 00 — Foundation, tests and CI/CD  (`feat/00-foundation`)
- A Next.js (latest, App Router, TS strict, src/, ESLint) app in the repo root, without the starter content.
- Tailwind v4, lucide-react, zod.
- `scripts/build-tokens.ts` → `src/styles/tokens.css`; `@theme` in `globals.css` resets the defaults and maps only the semantic tokens; the fonts via next/font as listed in CLAUDE.md; theme (system/light/dark) and next-intl wiring per CLAUDE.md.
- `scripts/check-design.ts` (`lint:design`), and the `typecheck`, `test`, `test:e2e`, `test:e2e:update` and `check` scripts.
- Vitest + Testing Library setup with one sample test; Playwright (Chromium; projects at 390px and 1440px) + @axe-core/playwright with a smoke test of the home page.
- `.github/workflows/ci.yml` exactly as described in CLAUDE.md (CI/CD), with npm and Playwright browser caching and the Playwright report uploaded on failure.
- `.github/dependabot.yml`, `.github/pull_request_template.md` (the Feature report headings), `.env.example`, `.gitignore` covering `.env*` (but not `.env.example`), and a `README.md` with plain-English run instructions.
- Done when: CI is green on the PR.

### 01 — UI building blocks + review page  (`feat/01-ui-kit`)
- `src/components/ui`: Button (primary, secondary), Input, Select, Label, FormField (with error), Card, Badge, SegmentedControl, StatusDot (with label), Accordion and Container, exactly per the Components table in DESIGN.md.
- A `/dev/ui` page (only when not in production) showing colour swatches, the type scale, spacing, and every component in every state.
- Tests: unit tests for SegmentedControl, Accordion and FormField; e2e + axe + visual snapshots of /dev/ui.

### 02 — Landing page  (`feat/02-landing`)
- Sections in `src/components/sections`, following DESIGN.md "Signature components" and the section order in `docs/content.md`: Nav (language + theme menus), Hero (Today timeline), HowItWorks (numbered steps + chat preview in the current locale), WeekGrid, NoReplyTimeline, Pricing (table), FAQ, WaitlistForm (UI only), Closing, AjrakBand, Footer.
- All strings from `messages/en.json` (built from `docs/content.md`); `ur` translated with `needsReview: true`. Light/dark themes via tokens.
- Pricing defaults to PKR when the `x-vercel-ip-country` header is `PK`, otherwise USD; the toggle switches without a reload.
- Nav links scroll smoothly to the sections; respect `prefers-reduced-motion`.
- Tests: unit (pricing toggle and country default), e2e (nav anchors, the toggle shows the correct prices, FAQ open/close, keyboard-only navigation), axe, and visual snapshots at 390px and 1440px.
- Self-review against the banned list in DESIGN.md before pushing, with the result listed in the report.

### 03 — Waitlist saves to Supabase  (`feat/03-waitlist`)
- A migration `supabase/migrations/*_waitlist.sql` (table per SPEC.md, RLS on, no public read).
- Server Action with zod validation, phone normalised to E.164, a honeypot field, duplicate email → friendly message, and the success state from content.md.
- If the Supabase env vars are missing, show a friendly "try again later" message and log a server warning. Never crash.
- Tests: unit (validation, phone normalising, action with Supabase mocked), e2e (happy path with a mocked action, error states), axe.
- Report → Needs you: create a Supabase project, the env vars to set in `.env.local` and Vercel, and how to run the migration (SQL editor, paste and run).

### 04 — Privacy Policy and Terms  (`feat/04-legal`)
- `/privacy` and `/terms` pages, plain English, contents as described below. A highlighted "Not an emergency or medical service" box on Terms. A `DRAFT — have this reviewed by a lawyer` code comment at the top of both files. Linked from the footer.
- Privacy covers: data collected (payer name/email/phone; parent name + WhatsApp number; contacts; check-in replies; payment status, never card details), purposes, processors (Meta/WhatsApp, Supabase, Vercel, Resend, Lemon Squeezy, Safepay), retention, deletion on request, no selling data, no marketing to parents, not for under-18 users, and the contact email.
- Terms cover: the service and its limits, no delivery guarantee, emergencies → call 1122 / local emergency number, subscriptions and the 7-day trial, cancellation, refunds (`TODO(owner)`), and acceptable use.
- Tests: e2e (pages load, footer links work), axe, visual snapshots.

### 05 — Launch readiness  (`feat/05-launch`)
- Metadata (title and description from content.md), an Open Graph image via next/og using the tokens, a wordmark favicon, sitemap.xml, robots.txt, a custom 404 page in the brand style, and security headers in next.config.
- Lighthouse CI step added to CI (mobile): Accessibility ≥ 95, Performance ≥ 90, SEO ≥ 95.
- Report → Needs you: Vercel import steps if it isn't connected, the production URL, and the exact URLs to give Meta (website + privacy policy).

### Later (not in the kickoff run)
06 Login + dashboard · 07 WhatsApp engine (templates, webhook, escalation scheduler) · 08 Payments (Lemon Squeezy, Safepay, prepaid packs) · 09 Admin, Sentry, uptime ping, pilot.
