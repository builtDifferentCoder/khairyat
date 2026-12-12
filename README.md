# Khairyat

Khairyat is a free daily check-in for people who live alone. See the [build spec](design/still-alive/BUILD.md) and [design guide](design/still-alive/DESIGN.md).

Use Node.js 24. Run `npm ci` and `npm run dev`, then open [localhost:3000](http://localhost:3000). See [.env.example](.env.example) for configuration and [Supabase migration steps](docs/foundation-migration.md) before changing a database.

Install Chromium with `npx playwright install chromium`. Use the [targeted local checks](AGENTS.md) for each PR. The full suite runs in CI.
