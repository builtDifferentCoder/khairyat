import { expect, test } from "@playwright/test";
import en from "../../messages/en.json";
import ur from "../../messages/ur.json";
import { expectNoSeriousA11yViolations, settle, THEMES, useTheme } from "./helpers";

test.describe("landing page", () => {
  test("shows the v2 sections in order with copy from content.md", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(en.meta.title);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(en.hero.title);
    const h2s = await page.locator("main h2").allTextContents();
    expect(h2s).toEqual([
      en.how.label,
      en.week.title,
      en.noReply.title,
      en.pricing.title,
      en.faq.label,
      en.waitlist.title,
      en.closing.title,
    ]);
    // Mono section numbers 01–05 sit on the section lines.
    for (const n of ["01", "02", "03", "04", "05"]) {
      await expect(page.locator("main section > div > div > .font-mono", { hasText: new RegExp(`^${n}$`) })).toHaveCount(1);
    }
    await expect(page.getByText(en.footer.notEmergency)).toBeVisible();
  });

  test("the hero visual is the Today timeline, not a phone mockup", async ({ page, isMobile }) => {
    await page.goto("/");
    const timeline = page.locator("figure").filter({ hasText: en.hero.timeline.caption });
    await expect(timeline).toBeVisible();
    await expect(timeline.getByText(en.hero.timeline.sent).filter({ visible: true })).toBeVisible();
    await expect(timeline.getByText(en.hero.timeline.replied).filter({ visible: true })).toBeVisible();
    await expect(timeline.getByText("09:12").filter({ visible: true }).first()).toBeVisible();
    // On mobile the axis is vertical (a list), on desktop horizontal.
    if (isMobile) await expect(timeline.locator("ol")).toBeVisible();
    else await expect(timeline.locator("ol")).toBeHidden();
  });

  test("the chat preview follows the site language", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#how-it-works").getByText(en.how.chat.incoming)).toBeVisible();
    await page.goto("/ur");
    await expect(page.locator("#how-it-works").getByText(ur.how.chat.incoming)).toBeVisible();
  });

  test("nav links scroll to their sections", async ({ page, isMobile }) => {
    test.skip(isMobile, "Section links are hidden on mobile; only the menus and button show.");
    await page.goto("/");
    for (const [link, id] of [
      [en.nav.how, "how-it-works"],
      [en.nav.pricing, "pricing"],
      [en.nav.faq, "faq"],
    ] as const) {
      await page.getByRole("navigation", { name: en.nav.main }).getByRole("link", { name: link }).click();
      await expect(page).toHaveURL(new RegExp(`#${id}$`));
      await expect(page.locator(`#${id}`)).toBeInViewport();
    }
  });

  test("the nav button goes to the waitlist form", async ({ page, isMobile }) => {
    test.skip(isMobile, "On phones the nav button is hidden; the hero button is right below.");
    await page.goto("/");
    await page.getByRole("navigation", { name: en.nav.main }).getByRole("link", { name: en.nav.cta }).click();
    await expect(page.locator("#waitlist")).toBeInViewport();
  });

  test("pricing defaults to USD and the toggle switches to PKR without a reload", async ({ page }) => {
    await page.goto("/");
    const pricing = page.locator("#pricing");
    await expect(pricing.getByRole("radio", { name: "USD" })).toHaveAttribute("aria-checked", "true");
    await expect(pricing.getByTestId("basic-monthly")).toHaveText("$5.99");
    await expect(pricing.getByTestId("family-monthly")).toHaveText("$9.99");

    await page.evaluate(() => ((window as unknown as { __noReload: boolean }).__noReload = true));
    await pricing.getByRole("radio", { name: "PKR" }).click();
    await expect(pricing.getByTestId("basic-monthly")).toHaveText("Rs 499");
    await expect(pricing.getByTestId("family-yearly")).toHaveText("Rs 8,999");
    expect(await page.evaluate(() => (window as unknown as { __noReload?: boolean }).__noReload)).toBe(true);
  });

  test("FAQ items open and close", async ({ page }) => {
    await page.goto("/");
    const q = page.getByRole("button", { name: en.faq.items.emergency.q });
    await q.click();
    await expect(q).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByRole("region", { name: en.faq.items.emergency.q })).toContainText("1122");
    await q.click();
    await expect(q).toHaveAttribute("aria-expanded", "false");
  });

  test("never scrolls sideways on a phone, in any language", async ({ page, isMobile }) => {
    test.skip(!isMobile, "Phone width only.");
    for (const path of ["/", "/ur", "/ur/privacy", "/terms"]) {
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
  });

  test("works with the keyboard only", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: en.nav.skip })).toBeFocused();

    const usd = page.locator("#pricing").getByRole("radio", { name: "USD" });
    await usd.focus();
    await page.keyboard.press("ArrowLeft");
    await expect(page.locator("#pricing").getByRole("radio", { name: "PKR" })).toBeFocused();
    await expect(page.locator("#pricing").getByTestId("basic-monthly")).toHaveText("Rs 499");

    const q = page.getByRole("button", { name: en.faq.items.cancel.q });
    await q.focus();
    await page.keyboard.press("Enter");
    await expect(q).toHaveAttribute("aria-expanded", "true");

    await page.keyboard.press("Tab");
    const outline = await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle);
    expect(outline).not.toBe("none");
  });

  for (const theme of THEMES) {
    test(`has no serious accessibility violations (${theme}, en + ur)`, async ({ page, context, baseURL }) => {
      await useTheme(context, baseURL, theme);
      await page.goto("/");
      await expectNoSeriousA11yViolations(page);
      await page.goto("/ur");
      await expectNoSeriousA11yViolations(page);
    });

    for (const locale of ["en", "ur"] as const) {
      test(`matches the visual snapshot (${locale}, ${theme})`, async ({ page, context, baseURL }) => {
        await useTheme(context, baseURL, theme);
        await page.goto(locale === "en" ? "/" : "/ur");
        await settle(page);
        await expect(page).toHaveScreenshot(`home-${locale}-${theme}.png`, { fullPage: true });
      });
    }
  }
});

test.describe("pricing for visitors in Pakistan", () => {
  test.use({ extraHTTPHeaders: { "x-vercel-ip-country": "PK" } });

  test("defaults to PKR (but the page stays in English)", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    const pricing = page.locator("#pricing");
    await expect(pricing.getByRole("radio", { name: "PKR" })).toHaveAttribute("aria-checked", "true");
    await expect(pricing.getByTestId("basic-monthly")).toHaveText("Rs 499");
  });
});
