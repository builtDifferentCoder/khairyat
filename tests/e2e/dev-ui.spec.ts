import { expect, test } from "@playwright/test";
import { expectNoSeriousA11yViolations, settle } from "./helpers";

test.describe("/dev/ui review page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/dev/ui");
  });

  test("shows every component section", async ({ page }) => {
    await expect(page.getByRole("heading", { level: 1, name: "UI review" })).toBeVisible();
    for (const name of [
      "Colours",
      "Type scale",
      "Spacing",
      "Radius and shadow",
      "Buttons",
      "Form fields",
      "Cards and badges",
      "Segmented control",
      "Status dots",
      "Accordion",
    ]) {
      await expect(page.getByRole("heading", { level: 2, name })).toBeVisible();
    }
  });

  test("interactive components work in the browser", async ({ page }) => {
    const usd = page.getByRole("radio", { name: "Outside Pakistan (USD)" });
    await usd.click();
    await expect(usd).toHaveAttribute("aria-checked", "true");

    const cancel = page.getByRole("button", { name: "Can I cancel?" });
    await cancel.click();
    await expect(cancel).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByRole("region", { name: "Can I cancel?" })).toContainText("Anytime");
  });

  test("has no serious accessibility violations", async ({ page }) => {
    await expectNoSeriousA11yViolations(page);
  });

  test("matches the visual snapshot", async ({ page }) => {
    await settle(page);
    await expect(page).toHaveScreenshot("dev-ui.png", { fullPage: true });
  });
});
