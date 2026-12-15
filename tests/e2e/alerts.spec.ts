import { expect, test } from "@playwright/test";
import { expectNoSeriousA11yViolations, freshEmail, seedLinkReview, settle, signIn, THEMES, useTheme } from "./helpers";

test.beforeEach(async ({ page, context, baseURL }, info) => {
  // Dev can repeatedly reload dynamic routes while compiling them.
  if (!process.env.CI) await page.routeWebSocket(/\/_next\/hmr(?:\?|$)/, () => {});
  const id = freshEmail(info, "alerts").split("@")[0];
  await seedLinkReview(context, baseURL, id);
});

test("accepts an email invitation once and offers notifications", async ({ page, context, baseURL }) => {
  test.setTimeout(60_000);
  await page.goto("/invite/review");
  await settle(page);
  await page.getByRole("button", { name: "Accept", exact: true }).click();
  await expect(page).toHaveURL(/\/connect$/);
  await expect(page.getByRole("heading", { name: "You're one of Ali's people." })).toBeVisible();
  await expect(page.getByRole("link", { name: "Get alerts as notifications" })).toBeVisible();
  await page.goto("/invite/review");
  await expect(page.getByRole("heading", { name: "This link has expired or was already used." })).toBeVisible();
  await signIn(context, baseURL, "sara@example.test");
  await page.goto("/connect");
  await settle(page);
  await page.getByRole("button", { name: "Link this account" }).click();
  await expect(page.getByRole("button", { name: "Turn on notifications" })).toBeVisible();
});

test("leaves an alert open on GET and resolves it when the contact confirms", async ({ page }) => {
  await page.goto("/alert/review");
  await expect(page.getByRole("link", { name: "Call Ali" })).toHaveAttribute("href", "tel:+442079460000");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Ali hasn't checked in today." })).toBeVisible();
  await settle(page);
  const post = page.waitForRequest((request) => request.method() === "POST" && new URL(request.url()).pathname === "/alert/review");
  await page.getByRole("button", { name: "I've reached him, he's fine" }).click();
  await post;
  await expect(page.getByRole("heading", { name: "Ali is okay." })).toBeVisible();
  await page.reload();
  await expect(page.getByText("One of their people has reached them.")).toBeVisible();
});

test("keeps an unshared phone private and unsubscribes after confirmation", async ({ page }) => {
  await page.goto("/alert/review-no-phone");
  await expect(page.getByRole("heading", { name: "Ali hasn't checked in today." })).toBeVisible();
  await expect(page.getByRole("link", { name: "Call Ali" })).toHaveCount(0);
  await page.goto("/unsubscribe/review");
  await settle(page);
  await page.getByRole("button", { name: "Stop being this person's contact" }).click();
  await expect(page.getByRole("heading", { name: "You won't get check-in alerts for Ali." })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "You won't get check-in alerts for Ali." })).toBeVisible();
});

test("lets a signed-in person opt in to sharing a phone number", async ({ page, context, baseURL }, info) => {
  await signIn(context, baseURL, freshEmail(info, "audit-phone"));
  await page.goto("/settings");
  await settle(page);
  await page.getByText("Account and security", { exact: true }).click();
  await page.getByLabel("Share a phone number").fill("+44 20 7946 0000");
  const saved = page.waitForResponse((response) =>
    response.request().method() === "POST" && new URL(response.url()).pathname === "/settings");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  expect((await saved).ok()).toBe(true);
  await page.reload();
  await page.getByText("Account and security", { exact: true }).click();
  await expect(page.getByLabel("Share a phone number")).toHaveValue("+442079460000");
});

for (const theme of THEMES) {
  test(`invite and alert screens match their ${theme} snapshots`, async ({ page, context, baseURL }) => {
    await useTheme(context, baseURL, theme);
    for (const route of ["invite", "alert"]) {
      await page.goto(`/${route}/review`);
      await expect(page.getByRole("heading", { name: /Ali/ })).toBeVisible();
      await settle(page);
      await expectNoSeriousA11yViolations(page);
      await expect(page).toHaveScreenshot(`${route}-${theme}.png`, { fullPage: true, maxDiffPixelRatio: 0.01 });
    }
  });
}
