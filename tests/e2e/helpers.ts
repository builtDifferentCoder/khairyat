import AxeBuilder from "@axe-core/playwright";
import { expect, type BrowserContext, type Page } from "@playwright/test";

export const THEMES = ["light", "dark"] as const;
export type TestTheme = (typeof THEMES)[number];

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
