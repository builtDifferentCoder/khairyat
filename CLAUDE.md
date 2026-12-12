# CLAUDE.md — Khairyat

Khairyat is a free daily check-in for people who live alone. “Still alive?” is the daily question. Khairyat is the product name.

## Sources of truth

- [Build spec](design/still-alive/BUILD.md) governs the product and the order of work.
- [Design guide](design/still-alive/DESIGN.md) and [mockups](design/still-alive/mockups/) govern screens and copy. Use website copy from the guide and the visual style from the website references.
- [Design tokens](design/tokens.json) drive the generated Tailwind theme. Regenerate it with `npm run tokens`.
- [English messages](messages/en.json) supply app text through next-intl. Keep the locale registry and translation checks ready for future languages.

## Design and conventions

Use semantic tokens for colour, typography, spacing, shapes and motion. Never edit generated token files by hand or use default Tailwind colours, arbitrary values, inline colours or theme variants. Add a description for each new token. Use Nunito and Nunito Sans, lucide-react for icons, and Zod for validation. Use logical properties, semantic controls, WCAG AA contrast and visible focus. Use translated messages for all user-facing strings. Do not invent copy, pricing, legal terms or claims. Mark missing copy with `TODO(copy)` and report it.

Store system, light or dark in the theme cookie and apply it before first paint. Keep the Supabase auth, database and service role on the server. Tests use mocks and must work without production secrets or external services.

## Local testing and UX review

- Always run `npm run typecheck` and `npm run lint`. Run Vitest only for changed files with `npx vitest run <paths>` or `npx vitest related <changed files>`. Run only the affected Playwright spec and one project locally.
- Run `npm run ux:audit -- <changed routes>`. Update visual baselines only for the changed screens. CI runs the full production build, unit suite, browser suite, visual checks and UX audit on every route.
- Before each PR, capture and open screenshots of each changed screen at 390px and 1440px in both themes. Compare with the matching reference and fix layout, wrapping, clipping, colours and missing states. List the screens reviewed in the PR.
- Audit at 320, 375, 390, 768, 1024 and 1440px in both themes. Interactive elements need pointer cursors, disabled controls need a disabled cursor, and phone touch targets need at least 44×44px. Check for horizontal scrolling, clipped text, overlapping controls, visible keyboard focus, hover and active states, serious or critical axe violations, console errors and failed requests.
- Include loading skeletons, empty and success states, errors with retry, long content and slow-network behaviour as applicable. Use a 40-character name and five people in relevant tests. Make linked cards clickable across the whole card.
- Keep visual baselines for key screens at 390px and 1440px in both themes. English is the only active language.

## Git and CI

1. Check out `main` and fast-forward it from GitHub. Create the feature branch named in the build spec.
2. Commit in logical steps with Conventional Commit messages. Keep environments and secrets out of Git. Only `.env.example` belongs in the repo.
3. Run the targeted local checks above. Push the branch and open a PR into `main`. Include the feature report in the PR body.
4. Watch CI. Diagnose failures and rerun only the failing spec locally. Never skip a failing test to get green.
5. Squash-merge when CI is green. Delete the feature branch after verifying its merge, and fast-forward local `main`. Never commit or push directly to `main`, rewrite it or force-push.
6. If GitHub CLI authentication or a rejected push blocks the work, tell the owner what to run.

## Feature report

Report what changed, how to see it, the test counts and screens reviewed, any TODOs or token changes, and a **Needs you** list. Provide exact setup steps when there is owner work. Do not ship new dependencies without a one-line reason.

Ask the owner for decisions involving money, legal terms or customer-facing wording absent from the approved copy. Build behind mocks when credentials are missing. Ask before destructive database work or deleting user data.
