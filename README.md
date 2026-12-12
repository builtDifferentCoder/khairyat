# Khairyat

Khairyat checks in with parents on WhatsApp and alerts family when a parent needs help or misses a check-in. This Next.js app includes a waitlist, family dashboard, WhatsApp simulator, and pilot admin tools. Supabase provides sign-in and storage.

Use Node.js 24 to match CI. Run `npm ci` and `npm run dev`, then open [localhost:3000](http://localhost:3000). See [.env.example](.env.example) for configuration and the [WhatsApp setup guide](docs/whatsapp-setup.md) for simulator and live setup.

Run `npm run check` for lint, translations, type checking, unit tests, and build. Install Chromium with `npx playwright install chromium`, then run `npm run test:e2e` and `npm run test:e2e:whatsapp`.
