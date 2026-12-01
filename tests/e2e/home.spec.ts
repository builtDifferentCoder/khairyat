import { expect, test } from "@playwright/test";
import { expectNoSeriousA11yViolations, settle } from "./helpers";

test.describe("landing page", () => {
  test("shows every section in order with the copy from content.md", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle("Khairiyat — A daily WhatsApp check-in for parents who live alone");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Know Ammi and Abbu are okay. Every single morning.",
    );
    const h2s = await page.getByRole("heading", { level: 2 }).allTextContents();
    expect(h2s).toEqual([
      "How it works",
      "One look tells you how the week went.",
      "Silence doesn’t go unnoticed.".replace("’", "'"),
      "Less than a cup of chai a week.",
      "FAQ",
      "Join the waitlist",
      "Tomorrow morning, know they're okay.",
    ]);
    await expect(page.locator('[lang="ur"][dir="rtl"]').first()).toBeVisible();
    await expect(page.getByText("Khairiyat is not an emergency or medical service.")).toBeVisible();
  });

  test("nav links scroll to their sections", async ({ page, isMobile }) => {
    test.skip(isMobile, "Section links are hidden on mobile; only the button shows.");
    await page.goto("/");
    for (const [link, id] of [
      ["How it works", "how-it-works"],
      ["Pricing", "pricing"],
      ["FAQ", "faq"],
    ] as const) {
      await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: link }).click();
      await expect(page).toHaveURL(new RegExp(`#${id}$`));
      await expect(page.locator(`#${id}`)).toBeInViewport();
    }
  });

  test("the nav button goes to the waitlist form", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Join the waitlist" }).click();
    await expect(page.locator("#waitlist")).toBeInViewport();
  });

  test("pricing defaults to USD and the toggle switches to PKR without a reload", async ({ page }) => {
    await page.goto("/");
    const pricing = page.locator("#pricing");
    await expect(pricing.getByRole("radio", { name: "Outside Pakistan (USD)" })).toHaveAttribute("aria-checked", "true");
    await expect(pricing.getByTestId("basic-monthly")).toHaveText("$5.99 / month");
    await expect(pricing.getByTestId("family-monthly")).toHaveText("$9.99 / month");

    await page.evaluate(() => ((window as unknown as { __noReload: boolean }).__noReload = true));
    await pricing.getByRole("radio", { name: "Pakistan (PKR)" }).click();
    await expect(pricing.getByTestId("basic-monthly")).toHaveText("Rs 499 / month");
    await expect(pricing.getByTestId("family-yearly")).toHaveText("or Rs 8,999 / year (2 months free)");
    expect(await page.evaluate(() => (window as unknown as { __noReload?: boolean }).__noReload)).toBe(true);
  });

  test("FAQ items open and close", async ({ page }) => {
    await page.goto("/");
    const q = page.getByRole("button", { name: "Is this an emergency service?" });
    await q.click();
    await expect(q).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByRole("region", { name: "Is this an emergency service?" })).toContainText("call 1122");
    await q.click();
    await expect(q).toHaveAttribute("aria-expanded", "false");
  });

  test("works with the keyboard only", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();

    // Toggle pricing with arrow keys.
    const usd = page.locator("#pricing").getByRole("radio", { name: "Outside Pakistan (USD)" });
    await usd.focus();
    await page.keyboard.press("ArrowLeft");
    await expect(page.locator("#pricing").getByRole("radio", { name: "Pakistan (PKR)" })).toBeFocused();
    await expect(page.locator("#pricing").getByTestId("basic-monthly")).toHaveText("Rs 499 / month");

    // Open a FAQ item with Enter.
    const q = page.getByRole("button", { name: "Can I cancel?" });
    await q.focus();
    await page.keyboard.press("Enter");
    await expect(q).toHaveAttribute("aria-expanded", "true");

    // Every focusable element shows a visible focus outline.
    await page.keyboard.press("Tab");
    const outline = await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle);
    expect(outline).not.toBe("none");
  });

  test("waitlist form shows errors, then the success message", async ({ page }, testInfo) => {
    await page.goto("/");
    const form = page.locator("#waitlist");
    await form.getByRole("button", { name: "Join the waitlist" }).click();
    await expect(form.getByLabel("Your name")).toHaveAttribute("aria-invalid", "true");
    await expect(form.getByLabel("Your name")).toBeFocused();

    await form.getByLabel("Your name").fill("Ayesha Khan");
    await form.getByLabel("Your email").fill(`home-${testInfo.project.name}-${Date.now()}@example.com`);
    await form.getByLabel("Your WhatsApp number").fill("+971 50 123 4567");
    await form.getByLabel("Where do you live?").selectOption("UAE");
    await form.getByLabel("Where does your parent live?").fill("Lahore");
    await form.getByRole("button", { name: "Join the waitlist" }).click();
    await expect(form.getByRole("status")).toHaveText(
      "You’re on the list. We’ll message you on WhatsApp when Khairiyat opens in your area.",
    );
  });

  test("has no serious accessibility violations", async ({ page }) => {
    await page.goto("/");
    await expectNoSeriousA11yViolations(page);
  });

  test("matches the visual snapshot", async ({ page }) => {
    await page.goto("/");
    await settle(page);
    await expect(page).toHaveScreenshot("home.png", { fullPage: true });
  });
});

test.describe("pricing for visitors in Pakistan", () => {
  test.use({ extraHTTPHeaders: { "x-vercel-ip-country": "PK" } });

  test("defaults to PKR", async ({ page }) => {
    await page.goto("/");
    const pricing = page.locator("#pricing");
    await expect(pricing.getByRole("radio", { name: "Pakistan (PKR)" })).toHaveAttribute("aria-checked", "true");
    await expect(pricing.getByTestId("basic-monthly")).toHaveText("Rs 499 / month");
  });
});
