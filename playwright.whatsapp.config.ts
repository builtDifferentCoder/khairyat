import { defineConfig, devices } from "@playwright/test";

const url = "http://localhost:3107";

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "whatsapp-simulator.spec.ts",
  outputDir: "test-results/whatsapp",
  fullyParallel: true,
  workers: 2,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    ...devices["Desktop Chrome"], baseURL: url, trace: "retain-on-failure",
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE },
  },
  projects: [
    { name: "mobile-390", use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
    { name: "desktop-1440", use: { viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: "node node_modules/next/dist/bin/next dev --port 3107",
    url: `${url}/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=simulator-e2e-verify&hub.challenge=ready`,
    timeout: 120_000,
    reuseExistingServer: !process.env.CI,
    env: { WHATSAPP_MODE: "mock", CRON_SECRET: "simulator-e2e-cron", WHATSAPP_APP_SECRET: "simulator-e2e-app", WHATSAPP_VERIFY_TOKEN: "simulator-e2e-verify" },
  },
});
