import { expect, test } from "@playwright/test";
import { expectNoSeriousA11yViolations } from "./helpers";

test("home page loads with the headline", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Khairiyat/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Know Ammi and Abbu are okay");
});

test("home page has no serious accessibility violations", async ({ page }) => {
  await page.goto("/");
  await expectNoSeriousA11yViolations(page);
});
