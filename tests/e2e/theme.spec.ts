import { expect, test } from "@playwright/test";
import en from "../../messages/en.json";
import { useTheme } from "./helpers";

const bg = (page: import("@playwright/test").Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);

const LIGHT_BG = "rgb(255, 255, 255)";
const DARK_BG = "rgb(11, 16, 32)"; // #0B1020 indigo-black

test.describe("night mode", () => {
  test("defaults to System, which follows the OS setting", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "system");
    expect(await bg(page)).toBe(LIGHT_BG);

    await page.emulateMedia({ colorScheme: "dark" });
    expect(await bg(page)).toBe(DARK_BG);
  });

  test("choosing Dark in the Appearance menu applies it and persists after reload", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: en.nav.main });
    await nav.getByRole("button", { name: en.nav.appearance }).click();
    await page.getByRole("menuitemradio", { name: en.nav.themes.dark }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    expect(await bg(page)).toBe(DARK_BG);

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    expect(await bg(page)).toBe(DARK_BG);

    // The footer menu shows the same choice.
    await page.getByRole("contentinfo").getByRole("button", { name: en.nav.appearance }).click();
    await expect(page.getByRole("menuitemradio", { name: en.nav.themes.dark })).toHaveAttribute("aria-checked", "true");
  });

  test("Light overrides a dark OS setting", async ({ page, context, baseURL }) => {
    await useTheme(context, baseURL, "light");
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    expect(await bg(page)).toBe(LIGHT_BG);
  });

  test("no flash: the saved theme is applied before the page's scripts run", async ({ page, context, baseURL }) => {
    await useTheme(context, baseURL, "dark");
    await page.emulateMedia({ colorScheme: "light" });
    // Block the app's JavaScript bundles: only the inline <head> script can set the theme.
    await page.route("**/_next/static/chunks/**/*.js", (route) => route.abort());
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    expect(await bg(page)).toBe(DARK_BG);
  });

  test("works on every page", async ({ page, context, baseURL }) => {
    await useTheme(context, baseURL, "dark");
    for (const path of ["/", "/privacy", "/terms", "/ur", "/nope"]) {
      await page.goto(path);
      // The 404 is rendered on the client, so wait for the theme to apply.
      await expect.poll(() => bg(page), { message: path }).toBe(DARK_BG);
    }
  });
});
