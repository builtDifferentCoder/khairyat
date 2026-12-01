import { expect, test } from "@playwright/test";
import { expectNoSeriousA11yViolations, settle } from "./helpers";

test.describe("launch readiness", () => {
  test("home page has the title, description and share image from content.md", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle("Khairiyat — A daily WhatsApp check-in for parents who live alone");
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

  test("sitemap.xml lists the public pages", async ({ request }) => {
    const res = await request.get("/sitemap.xml");
    expect(res.status()).toBe(200);
    const xml = await res.text();
    for (const path of ["/", "/privacy", "/terms"]) expect(xml).toContain(`${path}</loc>`);
    expect(xml).not.toContain("/dev/ui");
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
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("We couldn’t find that page.".replace("’", "'"));
    await page.getByRole("main").getByRole("link", { name: "Go to the home page" }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("has no serious accessibility violations", async ({ page }) => {
    await page.goto("/this-page-does-not-exist");
    await expectNoSeriousA11yViolations(page);
  });

  test("matches the visual snapshot", async ({ page }) => {
    await page.goto("/this-page-does-not-exist");
    await settle(page);
    await expect(page).toHaveScreenshot("not-found.png", { fullPage: true });
  });
});
