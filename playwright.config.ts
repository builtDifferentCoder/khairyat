import { defineConfig, devices } from "@playwright/test";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { randomUUID } from "node:crypto";
import { hashSync } from "bcryptjs";

process.env.E2E_ADMIN_SECRET ??= randomUUID();
process.env.E2E_ADMIN_PASSWORD ??= randomUUID();
process.env.E2E_ADMIN_HASH ??= hashSync(process.env.E2E_ADMIN_PASSWORD, 10);

const port = 3100;
const isCI = Boolean(process.env.CI);
const production = isCI || process.env.PLAYWRIGHT_PRODUCTION === "1";
const isAudit = process.env.UX_AUDIT === "1";
const resultsRoot = isCI ? "test-results" : join(tmpdir(), "khairyat-playwright");

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: isAudit ? "ux-audit.spec.ts" : "**/*.spec.ts",
  testIgnore: isAudit ? [] : "ux-audit.spec.ts",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  // Concurrent development requests can corrupt Next.js's local prerender manifest.
  workers: isCI ? 2 : production && isAudit ? 4 : 1,
  reporter: isCI ? [["html", { open: "never", outputFolder: isAudit ? "playwright-report/ux" : "playwright-report/e2e" }], ["github"]] : [["list"]],
  outputDir: join(resultsRoot, isAudit ? "ux" : "e2e"),
  use: {
    baseURL: `http://localhost:${port}`,
    trace: "retain-on-failure",
    reducedMotion: "reduce",
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE },
  },
  projects: isAudit ? [{ name: "ux", use: { ...devices["Desktop Chrome"] } }] : [
    { name: "mobile-390", use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
    { name: "desktop-1440", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: production ? `npm run start -- -p ${port}` : `npm run dev -- --port ${port}`,
    url: `http://localhost:${port}/robots.txt`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { E2E_AUTH_BYPASS: "1", E2E_FIXED_NOW: "2026-12-12T08:42:00Z", SENTRY_DSN: "", VAPID_PUBLIC_KEY: "" },
  },
});
