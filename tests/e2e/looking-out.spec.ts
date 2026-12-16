import { expect, test } from "@playwright/test";
import { expectNoSeriousA11yViolations, freshEmail, settle, signIn, stabilizeDevNavigation, THEMES, useTheme } from "./helpers";

test.beforeEach(async ({ page }) => {
  await stabilizeDevNavigation(page);
});

test("answers requests, shows statuses in the viewer's timezone, and clears an attended alert", async ({ page, context, baseURL }, info) => {
  await signIn(context, baseURL, freshEmail(info, "audit-looking-out-watching"));
  await page.goto("/looking-out-for");
  await settle(page);
  const main = page.getByRole("main");
  const requests = main.getByRole("region", { name: "New requests" });
  const omar = requests.getByRole("listitem").filter({ hasText: "Omar wants you" });
  const mariam = requests.getByRole("listitem").filter({ hasText: "Mariam wants you" });
  await expect(omar).toHaveCount(0);
  await expect(main.getByRole("heading", { name: "Omar" })).toHaveCount(0);
  await expect(main.getByText(/No check-in by 08:37 \(13:37 Karachi\)/)).toBeVisible();
  await expect(main.getByText(/Asked at 08:32.*has until 10:32/)).toBeVisible();
  await expect(main.getByText(/Checked in at 08:12/)).toBeVisible();
  await expect(main.getByText("Paused", { exact: true })).toBeVisible();
  await expect(main.getByText("Not asked yet", { exact: true })).toBeVisible();
  await expect(main.getByRole("link", { name: "Call Zara" })).toHaveAttribute("href", "tel:+442079460000");
  const nav = page.getByRole("navigation", { name: "App" });
  const tab = nav.getByRole("link", { name: "My people", exact: true });
  await expect(tab).toHaveAccessibleDescription("1 check-in needs attention");
  await expectNoSeriousA11yViolations(page);
  await main.getByRole("button", { name: "Add back Zara" }).click();
  await expect(main.getByText(/You can have up to 5 people/)).toBeVisible();

  await nav.getByRole("link", { name: "Invites" }).click();
  await expect(nav.getByRole("link", { name: "Invites" })).toHaveAccessibleDescription("2 new invites");
  await omar.getByRole("button", { name: "Accept" }).click();
  await expect(omar).toHaveCount(0);
  await expect(page.getByText("Turn on notifications so you'll hear if Omar misses a check-in")).toBeVisible();
  await main.getByRole("button", { name: "Skip for now" }).click();
  await expect(main.getByRole("button", { name: /Turn on notifications so you'll hear if Omar/ })).toBeVisible();
  await mariam.getByRole("button", { name: "Decline" }).click();
  await expect(mariam).toHaveCount(0);
  await tab.click();
  await main.getByRole("link", { name: "Looking out for" }).click();
  await expect(main.getByRole("heading", { name: "Omar", exact: true })).toBeVisible();
  await expect(main.getByRole("heading", { name: "Mariam" })).toHaveCount(0);

  await main.getByRole("button", { name: "I've reached them" }).click();
  await expect(main.getByText("Someone reached them.")).toBeVisible();
  await expect(main.getByRole("link", { name: "Call Zara" })).toHaveCount(0);
  await expect(tab).not.toHaveAttribute("aria-describedby");
  await page.reload();
  await expect(main.getByText("Someone reached them.")).toBeVisible();
});

test("adds someone back once and keeps the desktop account menu in the sidebar", async ({ page, context, baseURL }, info) => {
  await signIn(context, baseURL, freshEmail(info, "audit-return-watching"));
  await page.goto("/looking-out-for");
  const zara = page.getByRole("listitem").filter({hasText:"Zara"});
  await zara.getByRole("button", {name:"Add back Zara"}).click();
  await expect(zara.getByText("Invite sent")).toBeVisible();
  await page.reload();
  await expect(zara.getByText("Invite sent")).toBeVisible();
  await page.setViewportSize({width:1440,height:900});
  await page.getByRole("complementary").getByRole("button", {name:"Account menu"}).click();
  await expect(page.getByRole("menuitem",{ name: "Streaks" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.setViewportSize({width:390,height:844});
  await expect(page.locator("header").getByRole("button",{name:"Account menu"})).toBeVisible();
});

test("five tabs, private account menu, room response, rotation and consent", async ({ page, context, baseURL }, info) => {
  await signIn(context, baseURL, freshEmail(info, "audit-invites-watching"));
  await page.goto("/invites");
  const nav = page.getByRole("navigation", { name: "App" });
  await expect(nav.getByRole("link")).toHaveCount(5);
  await expect(nav.getByRole("link").last()).toHaveAccessibleName("Settings");
  await page.getByRole("button", { name: "Account menu" }).click();
  await expect(page.getByRole("menuitem", { name: "Settings" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page).toHaveTitle(/\(3\) Khairyat/);
  await page.getByRole("listitem").filter({ hasText: "Ghost Room" }).getByRole("button", { name: "Decline" }).click();
  await expect(page).toHaveTitle(/\(2\) Khairyat/);
  const link = page.getByRole("textbox", { name: "Your invite link" });
  const original = await link.inputValue();
  await nav.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Make a new invite link" }).click();
  await expect(page.getByText("Your new link is ready in Invites.")).toBeVisible();
  await nav.getByRole("link", { name: "Invites" }).click();
  await expect(link).not.toHaveValue(original);
  expect(original).toMatch(/\/i\/[2-9A-HJ-NP-Za-km-z]{8}$/);
  await page.goto("/i/00000000-0000-4000-8000-000000000001");
  await expect(page).toHaveURL(/\/i\/7Kp2vQ9a$/);
  await settle(page);
  await page.getByRole("button", { name: "Accept" }).click();
  await expect(page.getByText("Turn on notifications so you'll hear if Hamza misses a check-in")).toBeVisible();
  await page.getByRole("button", { name: "Get alerts by email instead" }).click();
  await page.getByLabel("Email for alerts").fill("contact@example.test");
  await page.getByRole("button", { name: "Send verification code" }).click();
  await page.getByLabel("Enter the 6-digit code from your email").fill("123456");
  await page.getByRole("button", { name: "Confirm email" }).click();
  await expect(page.getByText("Email alerts are on.")).toBeVisible();
});

test("shares a short link before the email form", async ({ context, baseURL, page }, info) => {
  await signIn(context, baseURL, freshEmail(info, "audit-add"));
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async (value: string) => sessionStorage.setItem("copy", value) } });
  });
  await page.goto("/people/add");
  await page.getByRole("button", { name: "Share", exact: true }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  const link = await page.getByLabel("Your invite link").inputValue();
  expect(await page.evaluate(() => sessionStorage.getItem("copy"))).toBe(link);
  const href = await page.getByRole("link", { name: "WhatsApp" }).getAttribute("href");
  expect(new URL(href!).searchParams.get("text")).toBe("I'm using Khairyat. If I ever miss a check-in, it'll tell you. Tap to be one of my people: " + link);
});

for (const theme of THEMES) {
  test(`Invites matches its ${theme} snapshot`, async ({ page, context, baseURL }, info) => {
    await useTheme(context, baseURL, theme);
    await signIn(context, baseURL, freshEmail(info, "audit-invites-watching"));
    await page.goto("/invites");
    await expect(page.getByText("3 new", { exact: true })).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot(`invites-${theme}.png`, { fullPage: true, maxDiffPixelRatio: 0.001 });
  });

  test(`Looking out for matches its ${theme} snapshot`, async ({ page, context, baseURL }, info) => {
    await useTheme(context, baseURL, theme);
    await signIn(context, baseURL, freshEmail(info, "audit-looking-out-watching"));
    await page.goto("/looking-out-for");
    await expect(page.getByRole("heading", { name: "Looking out for" })).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot(`looking-out-for-${theme}.png`, { fullPage: true, maxDiffPixelRatio: 0.01 });
  });
}
