<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Local testing and UX review

- Always run `npm run typecheck` and `npm run lint`. Run Vitest only for changed files with `npx vitest run <paths>` or `npx vitest related <changed files>`. Run only the affected Playwright spec and one project locally.
- Run `npm run ux:audit -- <changed routes>`. Update visual baselines only for the changed screens. CI runs the full production build, unit suite, browser suite, visual checks and UX audit on every route.
- Before each PR, capture and open screenshots of each changed screen at 390px and 1440px in both themes. Compare with the matching reference and fix layout, wrapping, clipping, colours and missing states. List the screens reviewed in the PR.
- Audit at 320, 375, 390, 768, 1024 and 1440px in both themes. Interactive elements need pointer cursors, disabled controls need a disabled cursor, and phone touch targets need at least 44×44px. Check for horizontal scrolling, clipped text, overlapping controls, visible keyboard focus, hover and active states, serious or critical axe violations, console errors and failed requests.
- Include loading skeletons, empty and success states, errors with retry, long content and slow-network behaviour as applicable. Use a 40-character name and five people in relevant tests. Make linked cards clickable across the whole card.
- Keep visual baselines for key screens at 390px and 1440px in both themes. English is the only active language.
