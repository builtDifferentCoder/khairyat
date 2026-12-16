import { adminCookie, deriveAdminKey, issueAdminSession } from "../../src/lib/auth/admin-session";
import AxeBuilder from "@axe-core/playwright";
import { expect, type BrowserContext, type Page } from "@playwright/test";

export const THEMES = ["light", "dark"] as const;
export type TestTheme = (typeof THEMES)[number];

export async function submitStaleCheckIn(page: Page) {
  const checkIn = page.getByRole("button", { name: /Yep/ });
  await page.locator("form").filter({ has: checkIn }).evaluate((form) => {
    form.addEventListener("formdata", (event) => {
      (event as FormDataEvent).formData.set("id", "6c4617b9-4906-4cbb-b301-000000000002");
    }, { once: true });
  });
  await checkIn.click();
  await expect(page.getByRole("alert").filter({ hasText: "We couldn't save your check-in." }))
    .toHaveText("We couldn't save your check-in. Reload Today before trying again.");
}

/** Fails on any serious or critical axe violation (WCAG 2.x A/AA). */
export async function expectNoSeriousA11yViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(
    serious.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`),
  ).toEqual([]);
}

/** Saves a theme choice the same way the Appearance menu does, before the page loads. */
export async function useTheme(context: BrowserContext, baseURL: string | undefined, theme: TestTheme) {
  await context.addCookies([{ name: "theme", value: theme, url: baseURL ?? "http://localhost:3100" }]);
}

/** Waits for web fonts and streamed content so visual snapshots are stable. */
export async function settle(page: Page) {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
}

/** Keep the development handshake and diagnostics while suppressing page reloads during a test. */
export async function stabilizeDevNavigation(page: Page) {
  if (process.env.CI) return;
  await page.routeWebSocket(/\/_next\/hmr(?:\?|$)/, (socket) => {
    const server = socket.connectToServer();
    server.onMessage((message) => {
      if (typeof message !== "string" || /"type"\s*:\s*"turbopack-connected"/.test(message)) socket.send(message);
    });
  });
}

/** Test-only sign-in (see src/lib/auth/test-mode.ts). Each test uses its own email, so its data is its own. */
export const TEST_USER_COOKIE = "khairyat-e2e-user";

export async function signIn(context: BrowserContext, baseURL: string | undefined, email: string) {
  if (email === "owner-admin@example.test") {
    const hash = process.env.E2E_ADMIN_HASH!;
    const signingKey = deriveAdminKey(process.env.E2E_ADMIN_SECRET!, hash);
    await context.addCookies([{ name: adminCookie, value: issueAdminSession({ email, hash, signingKey }),
      url: baseURL ?? "http://localhost:3100", httpOnly: true, sameSite: "Strict" }]);
    return;
  }
  await context.addCookies([
    { name: TEST_USER_COOKIE, value: encodeURIComponent(email), url: baseURL ?? "http://localhost:3100" },
  ]);
}

export async function seedLinkReview(context: BrowserContext, baseURL: string | undefined, id: string, accepted = false) {
  const url = baseURL ?? "http://localhost:3100";
  await context.addCookies([
    { name: "khairyat-e2e-links", value: accepted ? `accepted-${id}` : id, url },
    ...(accepted ? [{ name: "khairyat-connect", value: "review", url }] : []),
  ]);
}

/** A fresh email per test (and per browser size), so parallel tests never share data. */
export function freshEmail(testInfo: { project: { name: string }; title: string }, prefix = "e2e") {
  const slug = testInfo.title.replace(/\W+/g, "-").slice(0, 40);
  return `${prefix}-${testInfo.project.name}-${slug}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`.toLowerCase();
}
