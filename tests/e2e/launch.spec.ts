import { expect, test } from "@playwright/test";
import en from "../../messages/en.json";
import ur from "../../messages/ur.json";
import { expectNoSeriousA11yViolations, settle, THEMES, useTheme } from "./helpers";

test.describe("launch readiness", () => {
  test("home page has the title, description and share image from content.md", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(en.meta.title);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      "Every morning your parent gets one WhatsApp message. One tap says they're fine. If they don't reply, you'll know within hours, not days.",
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /opengraph-image/);
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");
    await expect(page.locator('link[rel="icon"]').first()).toHaveAttribute("href", /icon/);
  });

  test("the share image and favicon are PNGs", async ({ request, page }) => {
    await page.goto("/");
    for (const selector of ['meta[property="og:image"]', 'link[rel="icon"]']) {
      const attr = selector.startsWith("meta") ? "content" : "href";
      const url = new URL((await page.locator(selector).first().getAttribute(attr))!, page.url());
      const res = await request.get(url.pathname + url.search);
      expect(res.status()).toBe(200);
      expect(res.headers()["content-type"]).toBe("image/png");
    }
  });

  test("sitemap.xml lists every page in every language on https://khairyat.com", async ({ request }) => {
    const res = await request.get("/sitemap.xml");
    expect(res.status()).toBe(200);
    const xml = await res.text();
    for (const path of ["/", "/privacy", "/terms", "/ur", "/ur/privacy", "/ur/terms"]) {
      expect(xml).toContain(`<loc>https://khairyat.com${path}</loc>`);
    }
    expect(xml).not.toContain("/dev/ui");
    expect(xml).not.toContain("www.khairyat.com");
  });

  test("each page has a canonical link on https://khairyat.com", async ({ page }) => {
    for (const [path, canonical] of [
      ["/", "https://khairyat.com"],
      ["/privacy", "https://khairyat.com/privacy"],
      ["/ur/terms", "https://khairyat.com/ur/terms"],
    ]) {
      await page.goto(path);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", canonical);
    }
    await page.goto("/");
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /^https:\/\/khairyat\.com\/opengraph-image/);
  });

  test("the brand is Khairyat everywhere, with hello@khairyat.com", async ({ page }) => {
    for (const path of ["/", "/privacy", "/terms"]) {
      await page.goto(path);
      const text = await page.locator("body").innerText();
      expect(text, path).not.toMatch(/khairiyat/i);
      expect(text, path).toContain("hello@khairyat.com");
    }
    await page.goto("/");
    await expect(page.getByRole("banner").getByRole("link", { name: en.nav.brand })).toBeVisible();
  });

  test("robots.txt allows the site, blocks /dev/ and points to the sitemap", async ({ request }) => {
    const text = await (await request.get("/robots.txt")).text();
    expect(text).toContain("Allow: /");
    expect(text).toContain("Disallow: /dev/");
    expect(text).toMatch(/Sitemap: .*\/sitemap\.xml/);
  });

  test("responses carry security headers", async ({ request }) => {
    const headers = (await request.get("/")).headers();
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["strict-transport-security"]).toContain("max-age=");
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["permissions-policy"]).toContain("camera=()");
    expect(headers["x-powered-by"]).toBeUndefined();
  });
});

test.describe("404 page", () => {
  test("unknown URLs get a branded 404 with a way home", async ({ page }) => {
    const res = await page.goto("/this-page-does-not-exist");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(en.notFound.title);
    await page.getByRole("main").getByRole("link", { name: en.notFound.cta }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  for (const theme of THEMES) {
    test(`has no serious accessibility violations (${theme})`, async ({ page, context, baseURL }) => {
      await useTheme(context, baseURL, theme);
      await page.goto("/this-page-does-not-exist");
      await expectNoSeriousA11yViolations(page);
    });

    test(`matches the visual snapshot (${theme})`, async ({ page, context, baseURL }) => {
      await useTheme(context, baseURL, theme);
      await page.goto("/this-page-does-not-exist");
      await settle(page);
      await expect(page).toHaveScreenshot(`not-found-${theme}.png`, { fullPage: true });
    });

    test(`matches the Urdu 404 snapshot (${theme})`, async ({ page, context, baseURL }) => {
      await useTheme(context, baseURL, theme);
      expect((await page.goto("/ur/this-page-does-not-exist"))?.status()).toBe(404);
      await expect(page.getByRole("heading", { name: ur.notFound.title })).toBeVisible();
      await settle(page);
      await expectNoSeriousA11yViolations(page);
      await expect(page).toHaveScreenshot(`not-found-ur-${theme}.png`, { fullPage: true });
    });
  }
});
