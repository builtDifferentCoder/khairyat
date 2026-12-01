# Khairiyat

A daily WhatsApp check-in for parents who live alone. Every morning the parent
gets one message; if they don't reply, their children are alerted.

## Run it on your computer

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

To use the waitlist with a real database, copy `.env.example` to `.env.local`
and fill in the values. Without them the site still runs and shows a friendly
"try again later" message on the form.

## Useful commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the site locally with live reload |
| `npm run tokens` | Regenerate `src/styles/tokens.css` after editing `design/tokens.json` |
| `npm run check` | Lint, design lint, translation check, typecheck, unit tests and production build |
| `npm run i18n:check` | Fails if a language is missing any text that English has |
| `npm run test:e2e` | Browser tests, accessibility scans and screenshots (builds first) |
| `npm run test:e2e:update` | Accept new screenshots after an intentional design change |
| `npx lhci autorun` | Lighthouse on mobile (needs `npm run build` first) |

## Languages and night mode

- English is the default at `/`. Urdu lives at `/ur`. Visitors only see another language if they pick it from the globe menu; the site never switches on its own.
- All website text is in `messages/en.json` (English, from `docs/content.md`) and `messages/ur.json` (Urdu).
- **To add a language:** add `messages/<code>.json` (a full translation of `en.json`) and one entry in `src/i18n/locales.ts`. `npm run i18n:check` fails if any key is missing.
- Night mode: System (default), Light or Dark from the sun/moon menu. The choice is remembered in a cookie.

## Where things live

- `design/`: the design tokens and design guide (the source of truth for the look).
- `docs/`: website copy, product spec and the build plan.
- `messages/`: the website text in each language.
- `src/app`: pages. `src/components`: UI building blocks and page sections.
- `tests/unit`: Vitest tests. `tests/e2e`: Playwright tests.

## Visual snapshots

Screenshots are stored per platform (`-win32.png`, `-linux.png`). CI runs on
Linux. If CI says new Linux baselines were created, download the
`linux-snapshots` artifact from the failed run, check the images, and commit
them into `tests/e2e/`.

## Deploys

Vercel deploys every pushed branch to a preview URL, and `main` to production.
