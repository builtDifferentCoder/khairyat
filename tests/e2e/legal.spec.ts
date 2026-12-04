import { expect, test } from "@playwright/test";
import en from "../../messages/en.json";
import ur from "../../messages/ur.json";
import { expectNoSeriousA11yViolations, settle, THEMES, useTheme } from "./helpers";

const PAGES = [
  { path: "/privacy", title: en.legal.privacy.title, link: en.footer.privacy },
  { path: "/terms", title: en.legal.terms.title, link: en.footer.terms },
] as const;

for (const { path, title, link } of PAGES) {
  test.describe(path, () => {
    test("loads with its heading and footer", async ({ page }) => {
      const res = await page.goto(path);
      expect(res?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
      await expect(page.getByRole("contentinfo").getByText(en.footer.notEmergency)).toBeVisible();
    });

    test("is linked from the home page footer", async ({ page }) => {
      await page.goto("/");
      await page.getByRole("contentinfo").getByRole("link", { name: link, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    });

    for (const theme of THEMES) {
      test(`has no serious accessibility violations (${theme})`, async ({ page, context, baseURL }) => {
        await useTheme(context, baseURL, theme);
        await page.goto(path);
        await expectNoSeriousA11yViolations(page);
      });

      test(`matches the visual snapshot (${theme})`, async ({ page, context, baseURL }) => {
        await useTheme(context, baseURL, theme);
        await page.goto(path);
        await settle(page);
        await expect(page).toHaveScreenshot(`${path.slice(1)}-${theme}.png`, { fullPage: true });
      });

      test(`matches the Urdu visual snapshot (${theme})`, async ({ page, context, baseURL }) => {
        await useTheme(context, baseURL, theme);
        await page.goto(`/ur${path}`);
        const key = path === "/privacy" ? "privacy" : "terms";
        await expect(page.getByRole("heading", { level: 1, name: ur.legal[key].title })).toBeVisible();
        await settle(page);
        await expectNoSeriousA11yViolations(page);
        await expect(page).toHaveScreenshot(`${key}-ur-${theme}.png`, { fullPage: true });
      });
    }
  });
}

test("terms has the not-an-emergency box with 1122", async ({ page }) => {
  await page.goto("/terms");
  const note = page.getByRole("note", { name: en.legal.terms.notice.title });
  await expect(note).toBeVisible();
  await expect(note).toContainText("1122");
});

test("privacy lists every processor", async ({ page }) => {
  await page.goto("/privacy");
  for (const name of ["Meta (WhatsApp)", "Supabase", "Vercel", "Resend", "Lemon Squeezy", "Safepay"]) {
    await expect(page.getByText(name, { exact: true })).toBeVisible();
  }
});

test("the legal contents, tabs, and waitlist link navigate", async ({ page }) => {
  await page.goto("/terms");
  await page.getByRole("navigation", { name: en.legal.contents }).getByRole("link", { name: new RegExp(en.legal.terms.service.title) }).click();
  await expect(page).toHaveURL(/#service$/);
  await page.getByRole("main").getByRole("link", { name: en.footer.privacy, exact: true }).click();
  await expect(page).toHaveURL(/privacy$/);
  await page.getByRole("navigation", { name: en.nav.main }).getByRole("link", { name: en.nav.cta }).click();
  await expect(page).toHaveURL(/#waitlist$/);
});
