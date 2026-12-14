import { expect, test } from "@playwright/test";
import { expectNoSeriousA11yViolations, settle, signIn, stabilizeDevNavigation, THEMES, useTheme as setTheme } from "./helpers";

test.beforeEach(async ({ page }) => { await stabilizeDevNavigation(page); });

test("opens Most Kept from the Club and identifies only your own row", async ({ page, context, baseURL }) => {
  await signIn(context, baseURL, "club-board-directory@example.test");
  await page.goto("/club");
  await expect(page.getByRole("heading", { name: "The Yep Club" })).toBeVisible();
  await page.getByRole("link", { name: "Most Kept", exact: true }).first().click();
  await expect(page).toHaveURL(/\/club\/leaderboard$/);
  await expect(page.getByRole("heading", { name: "Most Kept" })).toBeVisible();
  const ranked = page.getByRole("list", { name: "Most Kept" });
  await expect(ranked.getByRole("listitem")).toHaveCount(6);
  await expect(ranked.getByText("H (you)")).toBeVisible();
  await expect(ranked.getByText("Pakistan")).toBeVisible();
  await expect(ranked).not.toContainText("@example.test");
  const privacy = page.getByText("Only letters and countries are shown. Always.");
  await privacy.scrollIntoViewIfNeeded();
  await expect(privacy).toBeInViewport();
  await page.getByRole("link", { name: "Back to the club" }).click();
  await expect(page.getByRole("heading", { name: "The Yep Club" })).toBeVisible();
});

test("shows a clear empty board and keeps it unavailable while the Club is locked", async ({ page, context, baseURL }) => {
  await signIn(context, baseURL, "club-board-empty@example.test");
  await page.goto("/club/leaderboard");
  await expect(page.locator("[data-clear-state]")).toContainText("There’s nobody to show here yet.");
  await signIn(context, baseURL, "club-board-locked@example.test");
  await page.goto("/club/leaderboard");
  await expect(page.getByRole("list", { name: "Most Kept" })).toHaveCount(0);
  await expect(page.locator("[data-clear-state]")).toBeVisible();
});

test("shows the board skeleton while results stream in", async ({ page, context, baseURL }, info) => {
  test.skip(process.env.SPEED_CAPTURE !== "1" || info.project.name !== "mobile-390", "Captures both viewport sizes once");
  await signIn(context, baseURL, "club-board-loading@example.test");
  await context.addCookies([{ name: "khairyat-e2e-render-delay", value: "1700", url: baseURL! }]);
  for (const width of [390, 1440]) for (const theme of THEMES) {
    await setTheme(context, baseURL, theme);
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.goto("/club/leaderboard", { waitUntil: "commit" });
    const loading = page.locator('[data-route-skeleton="club-board"]').first();
    await expect(loading).toBeVisible({ timeout: 1_200 });
    await page.screenshot({ path: info.outputPath(`skeleton-leaderboard-${width}-${theme}.png`), animations: "disabled" });
    await expect(page.getByRole("heading", { name: "Most Kept" })).toBeVisible();
  }
});

for (const theme of THEMES) {
  test(`Most Kept matches its ${theme} snapshot`, async ({ page, context, baseURL }, info) => {
    await setTheme(context, baseURL, theme);
    await signIn(context, baseURL, `club-board-review-${info.project.name}-${theme}@example.test`);
    await page.goto("/club/leaderboard");
    await settle(page);
    await expectNoSeriousA11yViolations(page);
    await expect(page).toHaveScreenshot(`most-kept-${theme}.png`, { fullPage: true, maxDiffPixelRatio: 0.001 });
  });
}
