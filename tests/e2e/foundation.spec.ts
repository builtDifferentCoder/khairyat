import { expect, test } from "@playwright/test";
import { expectNoSeriousA11yViolations, settle, THEMES, useTheme } from "./helpers";

test("validates a magic-link email, then shows the sent state", async ({ page }) => {
  await page.goto("/login");
  const email = page.getByRole("textbox", { name: "Email" });
  const send = page.getByRole("button", { name: "Email me a sign-in link" });
  await email.fill("invalid");
  await send.click();
  await expect(email).toHaveAttribute("aria-invalid", "true");
  await email.fill("person@example.test");
  await send.click();
  await expect(page.getByRole("heading", { name: "Check your inbox" })).toBeVisible();
  await page.getByRole("button", { name: "Use a different email" }).click();
  await expect(email).toBeVisible();
});

test("Google sign-in, then sign-out", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "Continue with Google" }).click();
  await expect(page).toHaveURL(/\/setup\/time$/);
  await page.goto("/");
  await expect(page.getByText(/Signed in as/)).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
});

test("saves the selected theme across pages and reloads", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Appearance" }).click();
  await page.getByRole("menuitemradio", { name: "Dark" }).click();
  await page.getByRole("link", { name: "Sign in" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

for (const theme of THEMES) {
  test(`sign-in accessibility and layout (${theme})`, async ({ page, context, baseURL }) => {
    await useTheme(context, baseURL, theme);
    await page.goto("/login");
    await settle(page);
    await expectNoSeriousA11yViolations(page);
    await expect(page).toHaveScreenshot(`login-${theme}.png`, { fullPage: true, maxDiffPixelRatio: 0.01 });
  });
}
