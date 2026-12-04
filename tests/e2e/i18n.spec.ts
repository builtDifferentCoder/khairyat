import { expect, test } from "@playwright/test";
import en from "../../messages/en.json";
import ur from "../../messages/ur.json";

test.describe("languages", () => {
  test("English is the default at /, left-to-right", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(en.hero.title);
  });

  test.describe("never auto-switches from the browser or country", () => {
    test.use({ locale: "ur-PK", extraHTTPHeaders: { "accept-language": "ur-PK,ur;q=0.9", "x-vercel-ip-country": "PK" } });

    test("an Urdu browser in Pakistan still gets English at /", async ({ page }) => {
      const res = await page.goto("/");
      expect(res?.url()).not.toContain("/ur");
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
    });
  });

  test("/ur renders right-to-left in Urdu with the Nastaliq font", async ({ page }) => {
    await page.goto("/ur");
    await expect(page.locator("html")).toHaveAttribute("lang", "ur");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(ur.hero.title);
    const family = await page.evaluate(() => getComputedStyle(document.querySelector("h1")!).fontFamily);
    expect(family).toMatch(/Nastaliq/i);
    // Times stay left-to-right in mono.
    const mono = page.locator("#no-reply ol .font-mono").first();
    await expect(mono).toHaveText("09:00");
    expect(await mono.evaluate((el) => getComputedStyle(el).direction)).toBe("ltr");
  });

  test("the Urdu font loads only on Urdu pages", async ({ page }) => {
    const loadedFamilies = () =>
      page.evaluate(async () => {
        await document.fonts.ready;
        return [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family).join(" ");
      });
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    expect(await loadedFamilies()).not.toMatch(/Nastaliq/i);
    await page.goto("/ur");
    await page.waitForLoadState("networkidle");
    expect(await loadedFamilies()).toMatch(/Nastaliq/i);
  });

  test("picking Urdu from the language menu switches, and the choice persists", async ({ page }) => {
    await page.goto("/");
    const footer = page.getByRole("contentinfo");
    await footer.getByRole("button", { name: en.nav.language }).click();
    const menu = page.getByRole("menu", { name: en.nav.language });
    await expect(menu.getByRole("menuitemradio")).toHaveText([en.nav.languageNames.en, en.nav.languageNames.ur]);
    await menu.getByRole("menuitemradio", { name: en.nav.languageNames.ur }).click();
    await expect(page).toHaveURL(/\/ur$/);
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");

    await page.reload();
    await expect(page).toHaveURL(/\/ur$/);

    // Visiting / again remembers the choice.
    await page.goto("/");
    await expect(page).toHaveURL(/\/ur$/);

    // Switching back to English goes to / and is remembered too.
    await page
      .getByRole("contentinfo")
      .getByRole("button", { name: ur.nav.language })
      .click();
    await page.getByRole("menuitemradio", { name: ur.nav.languageNames.en }).click();
    await expect(page).toHaveURL(/\/$/);
    await page.goto("/privacy");
    await expect(page).toHaveURL(/\/privacy$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });

  test("legal pages and the 404 are translated", async ({ page }) => {
    await page.goto("/ur/privacy");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(ur.legal.privacy.title);
    await page.goto("/ur/terms");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(ur.legal.terms.title);
    const res = await page.goto("/ur/nope");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(ur.notFound.title);
  });
});
