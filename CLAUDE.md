# CLAUDE.md — Khairyat

## What this is

Khairyat sends an elderly parent one WhatsApp message every morning ("Are you okay?" + buttons). If they don't reply, it alerts their children. The child pays: Rs 499/month in Pakistan or $5.99/month abroad. The parent installs nothing.

The owner is non-technical and does not review code. **You are expected to work autonomously:** plan, build, test, push, and report. Only stop to ask when a rule below says so.

## Source-of-truth files: read before writing code

| File | What it controls |
| --- | --- |
| `design/tokens.json` | Every colour, font, size, space, radius, shadow and motion value. |
| `design/DESIGN.md` and `design/v4/mockups/` (`design/v3/mockups/` for non-home layouts) | How the tokens are used, the components, the approved reference markup for each page, and what is banned. The guide takes precedence when it differs from a mockup. |
| `docs/content.md` | All website copy. Use it word for word. |
| `docs/SPEC.md` | Product behaviour and data model. |
| `docs/PROMPTS.md` | The feature list and the order to build it in. |

## Stack

- Next.js (App Router) + TypeScript (strict), React Server Components by default.
- Tailwind CSS v4, theme generated from tokens.
- Fonts via `next/font/google`: Nunito for headings and tabular figures and Nunito Sans for body copy. Noto Nastaliq Urdu is loaded only for Urdu.
- i18n: `next-intl` (App Router, `localePrefix: 'as-needed'` so English lives at `/` and others at `/ur`, …).
- Theming: semantic CSS variables with `data-theme` on `<html>`; no theme library unless it's needed to avoid a flash (if so, `next-themes`).
- Icons: `lucide-react` only. Validation: `zod`.
- Database and login: Supabase. Hosting: Vercel.
- Tests: Vitest + Testing Library (unit), Playwright + @axe-core/playwright (end-to-end, accessibility, visual snapshots).
- Later phases: Meta WhatsApp Cloud API, Lemon Squeezy (USD), Safepay (PKR), Resend, Sentry.

## Design rules (non-negotiable)

1. **Tokens only.** `src/styles/tokens.css` is generated from `design/tokens.json` by `scripts/build-tokens.ts` (`npm run tokens`). It writes primitives, then the semantic tokens: light values under `:root`, dark values under `[data-theme="dark"]` and under `@media (prefers-color-scheme: dark) { :root[data-theme="system"] }`. Never edit it by hand.
2. In the generated Tailwind v4 `@theme`, **reset the default palette, fonts, radii, shadows and spacing**, then map only the **semantic** tokens (`bg-bg`, `text-text`, `text-text-muted`, `border-border-strong`, `bg-coral`, `bg-plum`, `bg-ok`…). Components never use primitive tokens or the `dark:` variant; the dark theme comes only from token swaps. `bg-blue-500` must not exist.
3. **No arbitrary values:** no `bg-[#...]`, `text-[17px]` and no inline style colours. `npm run lint:design` must fail if any are found outside `design/` and `src/styles/tokens.css`.
4. Follow the banned list in `design/DESIGN.md`.
5. Mobile-first; check 390px, 768px and 1440px.
6. Accessibility: WCAG AA, visible focus rings, semantic elements, labels, Urdu wrapped in `lang="ur" dir="rtl"`, status never shown by colour alone.
7. If you need a value that isn't a token, add it to `design/tokens.json` with a `$description` explaining why, and list it under "Token changes" in your report. Never hardcode it.

## Copy and language rules

- `docs/content.md` is the English source; it becomes `messages/en.json`. Never invent testimonials, numbers, logos or claims.
- **No hardcoded user-facing strings in components.** Every string comes from `messages/<locale>.json` via next-intl. Add a lint check that fails on JSX text literals in `src/components` and `src/app` (allow-list: brand name, symbols).
- English (`en`) is the default and the only language shown unless the user picks another from the language menu. Never auto-redirect based on browser language or country.
- Locales are registered in one file, `src/i18n/locales.ts` (code, name in its own script, `dir`, font, `enabled`, `needsReview`). **Adding a language = adding `messages/<code>.json` + one entry in that file.** Nothing else should need to change.
- A test (`npm run i18n:check`, run in CI) fails if any enabled locale is missing a key that exists in `en.json`, or has extra keys.
- RTL: set `dir` on `<html>` from the locale. Use only logical CSS properties (start/end, `ms`/`me`/`ps`/`pe`); a lint rule flags `ml-`, `mr-`, `pl-`, `pr-`, `left-` and `right-` classes.
- Missing copy → visible `TODO(copy)` + listed in your report.

## Theme rules

- Three modes: system (default), light, dark. The choice is stored in a cookie and applied to `<html data-theme>` by an inline script in `<head>` before first paint (no flash).
- Every page gets e2e + visual snapshots in **both** light and dark, and axe runs in both.

## Git workflow (every feature)

1. `git checkout main && git pull`.
2. Create a branch named `feat/<phase-number>-<short-name>` (e.g. `feat/03-landing-page`). For fixes, use `fix/<short-name>`.
3. Commit in small, logical steps with Conventional Commit messages (`feat(landing): ...`, `test: ...`, `ci: ...`).
4. Before pushing, all local checks must pass: `npm run check` (= lint + lint:design + typecheck + test + build) and `npm run test:e2e`.
5. `git push -u origin <branch>`.
6. Open a pull request into `main` with `gh pr create`. The PR body contains the feature report (format below).
7. Wait for CI (`gh pr checks --watch`). If CI fails, fix it on the same branch and push again; repeat until green.
8. When CI is green, merge with `gh pr merge --squash --delete-branch=false` so the next feature builds on it. Then `git checkout main && git pull`.
9. **Never** push directly to `main`, never force-push, never rewrite history on `main`, and never commit secrets or `.env*` files (except `.env.example`).
10. If `gh` is not logged in or the push is rejected, stop and tell the owner exactly what to run (e.g. `gh auth login`).

## Testing rules

- Every feature ships with tests in the same PR:
  - **Unit (Vitest):** pure logic, components with behaviour (forms, toggles, accordions), server actions (with Supabase mocked).
  - **End-to-end (Playwright):** the user journey of the feature, on Chromium at 390px and 1440px.
  - **Accessibility:** an axe scan on every page; zero serious or critical violations.
  - **Visual snapshots:** Playwright `toHaveScreenshot` for each page at 390px and 1440px. Update snapshots only when the change is intentional, and say so in the report.
- Tests must not call real external services. Mock Supabase, WhatsApp, payment and email. If an env var is missing, the code must fail gracefully, and tests run without it.
- Never delete or skip a failing test to get green. Fix the code, or explain in the report why the test was wrong.

## CI/CD

- **CI:** GitHub Actions in `.github/workflows/ci.yml` runs on every pull request and every push to `main`: install (npm ci, cached), tokens check (regenerate tokens and fail if `tokens.css` differs), lint, lint:design, typecheck, unit tests, build, then Playwright e2e + axe + visual tests against the production build. Upload the Playwright report as an artifact on failure.
- **CD:** Vercel's Git integration. Every pushed branch gets a preview URL; `main` deploys to production. Don't add Vercel tokens to GitHub. If Vercel isn't connected yet, note it in the report; don't block on it.
- `.github/dependabot.yml` updates npm and GitHub Actions weekly.

## Code conventions

- Folders: `src/app`, `src/components/ui`, `src/components/sections`, `src/lib`, `tests/unit`, `tests/e2e`, `supabase/migrations`, `scripts`.
- One component per file, named exports, props typed.
- Forms: zod on client and server, submitted through Server Actions.
- No new packages without a one-line reason in the report.

## Secrets

- Never commit secrets. Use `.env.local` (gitignored) and keep `.env.example` with variable names only. Never print keys.
- Env vars (add as phases arrive): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_BUSINESS_ACCOUNT_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, `LEMONSQUEEZY_API_KEY`, `LEMONSQUEEZY_WEBHOOK_SECRET`, `SAFEPAY_API_KEY`, `SAFEPAY_SECRET`, `RESEND_API_KEY`.

## Commands

- `npm run dev`, `npm run tokens`
- `npm run lint`, `npm run lint:design`, `npm run typecheck`
- `npm run test` (Vitest), `npm run test:e2e` (Playwright), `npm run test:e2e:update` (update snapshots)
- `npm run check` = lint + lint:design + typecheck + test + build

## Feature report (PR body + message to the owner)

Plain English, short, for a non-technical owner:
1. **What's new:** 2–4 bullets the owner can understand.
2. **How to see it:** the Vercel preview URL if available, otherwise `npm run dev` + the path.
3. **Tests:** counts of unit, e2e and accessibility checks passed.
4. **Needs you:** accounts, keys or decisions required (or "nothing").
5. **TODOs and token changes.**

## When to stop and ask the owner

- A decision about money, legal wording, pricing or anything a customer sees that isn't in `docs/`.
- Missing credentials that block the feature (build everything else first, behind mocks).
- Anything destructive (deleting data, dropping tables, changing `main` history).
