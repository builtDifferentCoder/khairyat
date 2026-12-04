import { expect, test } from "@playwright/test";
import { expectNoSeriousA11yViolations, settle, THEMES, useTheme } from "./helpers";

test.describe("/dev/ui review page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/dev/ui");
  });

  test("shows every token and component in a light and a dark panel", async ({ page }) => {
    await expect(page.getByRole("heading", { level: 1, name: "UI review" })).toBeVisible();
    await expect(page.locator('[data-theme="light"]').getByRole("heading", { level: 2, name: "Light" })).toBeVisible();
    await expect(page.locator('[data-theme="dark"]').getByRole("heading", { level: 2, name: "Dark" })).toBeVisible();
    for (const name of [
      "Semantic colours",
      "Type scale",
      "Spacing and radius",
      "Buttons and links",
      "Form fields",
      "Card, badge, status",
      "Segmented control and menus",
      "Accordion",
    ]) {
      await expect(page.getByRole("heading", { level: 3, name })).toHaveCount(2);
    }
  });

  test("the dark panel really uses the dark tokens", async ({ page }) => {
    const bg = await page.locator('[data-theme="dark"]').first().evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(bg).toBe("rgb(14, 14, 14)");
  });

  test("interactive components work in the browser", async ({ page }) => {
    const usd = page.getByRole("radio", { name: "USD" }).first();
    await usd.click();
    await expect(usd).toHaveAttribute("aria-checked", "true");

    const cancel = page.getByRole("button", { name: "Can I cancel?" }).first();
    await cancel.click();
    await expect(cancel).toHaveAttribute("aria-expanded", "true");
  });

  test("has no serious accessibility violations", async ({ page }) => {
    await expectNoSeriousA11yViolations(page);
  });

  for (const locale of ["en", "ur"] as const) {
    for (const theme of THEMES) {
      test(`matches the visual snapshot (${locale}, ${theme})`, async ({ page, context, baseURL }) => {
        await useTheme(context, baseURL, theme);
        await page.goto(locale === "ur" ? "/ur/dev/ui" : "/dev/ui");
        await settle(page);
        await expectNoSeriousA11yViolations(page);
        const name = locale === "en" && theme === "light" ? "dev-ui.png" : `dev-ui-${locale}-${theme}.png`;
        await expect(page).toHaveScreenshot(name, { fullPage: true });
      });
    }
  }
});
