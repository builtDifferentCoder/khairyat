import { expect, test } from "@playwright/test";
import { expectNoSeriousA11yViolations, freshEmail, settle, signIn, stabilizeDevNavigation, THEMES, useTheme } from "./helpers";

test.beforeEach(async ({ page }) => {
  await stabilizeDevNavigation(page);
});

test("answers requests, shows statuses in the viewer's timezone, and clears an attended alert", async ({ page, context, baseURL }, info) => {
  await signIn(context, baseURL, freshEmail(info, "audit-looking-out-watching"));
  await page.goto("/looking-out-for");
  await settle(page);
  const main = page.getByRole("main");
  const requests = main.getByRole("region", { name: "New requests" });
  const omar = requests.getByRole("listitem").filter({ hasText: "Omar wants you" });
  const mariam = requests.getByRole("listitem").filter({ hasText: "Mariam wants you" });
  await expect(omar).toBeVisible();
  await expect(main.getByRole("heading", { name: "Omar" })).toHaveCount(0);
  await expect(main.getByText(/No check-in by 08:37 \(13:37 Karachi\)/)).toBeVisible();
  await expect(main.getByText(/Asked at 08:32.*has until 10:32/)).toBeVisible();
  await expect(main.getByText(/Checked in at 08:12/)).toBeVisible();
  await expect(main.getByText("Paused", { exact: true })).toBeVisible();
  await expect(main.getByText("Not asked yet", { exact: true })).toBeVisible();
  await expect(main.getByRole("link", { name: "Call Zara" })).toHaveAttribute("href", "tel:+442079460000");
  const nav = page.getByRole("navigation", { name: "App" });
  const tab = nav.getByRole("link", { name: "Looking out for", exact: true });
  await expect(tab).toHaveAccessibleDescription("1 check-in needs attention");
  await expectNoSeriousA11yViolations(page);

  await omar.getByRole("button", { name: "Accept" }).click();
  await expect(main.getByRole("heading", { name: "Omar" })).toBeVisible();
  await expect(omar).toHaveCount(0);
  await mariam.getByRole("button", { name: "Decline" }).click();
  await expect(mariam).toHaveCount(0);
  await expect(main.getByRole("heading", { name: "Mariam" })).toHaveCount(0);

  await main.getByRole("button", { name: "I've reached them" }).click();
  await expect(main.getByText("Someone reached them.")).toBeVisible();
  await expect(main.getByRole("link", { name: "Call Zara" })).toHaveCount(0);
  await expect(tab).not.toHaveAttribute("aria-describedby");
  await page.reload();
  await expect(main.getByText("Someone reached them.")).toBeVisible();
});

for (const theme of THEMES) {
  test(`Looking out for matches its ${theme} snapshot`, async ({ page, context, baseURL }, info) => {
    await useTheme(context, baseURL, theme);
    await signIn(context, baseURL, freshEmail(info, "audit-looking-out-watching"));
    await page.goto("/looking-out-for");
    await expect(page.getByRole("heading", { name: "Looking out for" })).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot(`looking-out-for-${theme}.png`, { fullPage: true, maxDiffPixelRatio: 0.01 });
  });
}
