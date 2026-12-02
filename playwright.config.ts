import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const isCI = !!process.env.CI;

/**
 * E2E, accessibility and visual tests run against the PRODUCTION build.
 * Locally the web server builds first; in CI the build step has already run.
 */
export default defineConfig({
  testDir: "./tests/e2e",
  testIgnore: "whatsapp-simulator.spec.ts",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  workers: isCI ? 2 : undefined,
  reporter: isCI ? [["html", { open: "never" }], ["github"]] : [["list"]],
  expect: {
    toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: "disabled" },
  },
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE },
  },
  projects: [
    {
      name: "mobile-390",
      use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
    },
    {
      name: "desktop-1440",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: {
    command: isCI || process.env.E2E_SKIP_BUILD ? `npm run start -- -p ${PORT}` : `npm run build && npm run start -- -p ${PORT}`,
    url: `http://localhost:${PORT}/robots.txt`,
    reuseExistingServer: !isCI,
    timeout: 240_000,
    // Supabase is never called in e2e tests: the waitlist and the dashboard use in-memory stores,
    // and sign-in uses the test-only bypass (src/lib/auth/test-mode.ts: localhost only, never on Vercel).
    // The clock is fixed so dashboard snapshots don't change from day to day.
    env: { WAITLIST_FAKE_STORE: "1", E2E_AUTH_BYPASS: "1", E2E_FIXED_NOW: "2026-12-02T10:30:00Z", E2E_ADMIN_OPS: "1", ADMIN_EMAILS: "pilot@example.test", SENTRY_DSN: "" },
  },
});
