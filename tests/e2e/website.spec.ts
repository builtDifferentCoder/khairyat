import { expect, test } from "@playwright/test";
import { expectNoSeriousA11yViolations, settle, stabilizeDevNavigation, THEMES, useTheme } from "./helpers";

test.beforeEach(async ({ page }) => {
  await stabilizeDevNavigation(page);
});

test("takes visitors from the home page to sign-up", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Live alone? Someone should know you're okay." })).toBeVisible();
  await settle(page);
  await page.getByRole("link", { name: "Get started, it's free", exact: true }).click();
  await expect(page).toHaveURL(/\/welcome$/);
  await expect(page.getByRole("link", { name: "Get started, it's free", exact: true })).toHaveAttribute("href", "/login");
});

test("explains the check-in and links to the public legal pages", async ({ page }) => {
  await page.goto("/");
  await settle(page);
  await page.getByRole("link", { name: "See how it works" }).click();
  await expect(page).toHaveURL(/#how-it-works$/);
  await expect(page.getByRole("heading", { name: "Pick your time" })).toBeVisible();
  const question = page.getByText("What if I'm on holiday?", { exact: true });
  await question.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Pause your check-ins in Settings until you're ready to start again.")).toBeVisible();
  const privacyLink = page.getByRole("link", { name: "Privacy", exact: true });
  await expect(privacyLink).toHaveCSS("text-decoration-line", "none");
  await privacyLink.hover();
  await expect(privacyLink).toHaveCSS("text-decoration-line", "underline");
  await privacyLink.click();
  await expect(page.getByRole("heading", { name: "Privacy", exact: true })).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/privacy$/);
  await expect(page.getByText(/Supabase handles sign-in/)).toBeVisible();
  const email = page.locator('main p a[href^="mailto:"]');
  await page.mouse.move(0, 0);
  await expect(email).toHaveCSS("text-decoration-line", "underline");
  await expectNoSeriousA11yViolations(page);
  await page.getByRole("link", { name: "Terms", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Terms", exact: true })).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/terms$/);
  await expect(page.getByRole("heading", { name: "Emergencies", exact: true })).toBeVisible();
  await expectNoSeriousA11yViolations(page);
});

for (const theme of THEMES) {
  test(`home is accessible and matches its ${theme} snapshot`, async ({ page, context, baseURL }) => {
    await useTheme(context, baseURL, theme);
    await page.goto("/");
    await settle(page);
    await expectNoSeriousA11yViolations(page);
    await expect(page).toHaveScreenshot(`home-${theme}.png`, { fullPage: true, maxDiffPixelRatio: 0.01 });
  });
}
