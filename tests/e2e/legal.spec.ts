import { expect, test } from "@playwright/test";
import { expectNoSeriousA11yViolations, settle } from "./helpers";

const PAGES = [
  { path: "/privacy", title: "Privacy Policy", link: "Privacy Policy" },
  { path: "/terms", title: "Terms", link: "Terms" },
] as const;

for (const { path, title, link } of PAGES) {
  test.describe(`${path}`, () => {
    test("loads with its heading and footer", async ({ page }) => {
      const res = await page.goto(path);
      expect(res?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
      await expect(page.getByText("Khairiyat is not an emergency or medical service.")).toBeVisible();
    });

    test("is linked from the home page footer", async ({ page }) => {
      await page.goto("/");
      await page.getByRole("contentinfo").getByRole("link", { name: link, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    });

    test("has no serious accessibility violations", async ({ page }) => {
      await page.goto(path);
      await expectNoSeriousA11yViolations(page);
    });

    test("matches the visual snapshot", async ({ page }) => {
      await page.goto(path);
      await settle(page);
      await expect(page).toHaveScreenshot(`${path.slice(1)}.png`, { fullPage: true });
    });
  });
}

test("terms has the not-an-emergency box with 1122", async ({ page }) => {
  await page.goto("/terms");
  const note = page.getByRole("note", { name: "Not an emergency or medical service" });
  await expect(note).toBeVisible();
  await expect(note).toContainText("1122");
});

test("privacy lists every processor", async ({ page }) => {
  await page.goto("/privacy");
  for (const name of ["Meta (WhatsApp)", "Supabase", "Vercel", "Resend", "Lemon Squeezy", "Safepay"]) {
    await expect(page.getByText(name, { exact: true })).toBeVisible();
  }
});

test("nav links on a legal page lead back to home sections", async ({ page, isMobile }) => {
  test.skip(isMobile, "Section links are hidden on mobile.");
  await page.goto("/terms");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Pricing" }).click();
  await expect(page).toHaveURL(/\/#pricing$/);
  await expect(page.locator("#pricing")).toBeInViewport();
});
