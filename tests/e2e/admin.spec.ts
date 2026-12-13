import { expect, test } from "@playwright/test";
import { freshEmail, settle, signIn, THEMES, useTheme } from "./helpers";

const owner = "owner-admin@example.test";
const staff = "staff-admin@example.test";
const sampleEmail = "alexandria.marguerite.fitzgerald.anderson@example.test";

test.beforeEach(async ({ page, context, baseURL }, info) => {
  if (!process.env.CI) await page.routeWebSocket(/\/_next\/hmr(?:\?|$)/, () => {});
  await context.addCookies([{
    name: "khairyat-e2e-admin", value: freshEmail(info).split("@")[0], url: baseURL ?? "http://localhost:3100",
  }]);
});

test("uses a separate sign-in and hides admin from ordinary accounts", async ({ page, context, baseURL }) => {
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Khairyat admin" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Email" })).toBeVisible();
  await page.getByRole("link", { name: /google/i }).click();
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  await signIn(context, baseURL, "ordinary@example.test");
  for (const route of ["/admin", "/admin/users", "/admin/roles"]) {
    expect((await page.goto(route))?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: /page not found/i })).toBeVisible();
  }
});

test("finds users, reads their history and confirms account actions", async ({ page, context, baseURL }) => {
  test.setTimeout(60_000);
  await signIn(context, baseURL, owner);
  await page.goto("/admin/users");
  await expect(page.getByText("18 users · Page 1")).toBeVisible();
  await page.getByRole("link", { name: "Next" }).click();
  await expect(page.getByText("18 users · Page 2")).toBeVisible();
  await page.getByRole("searchbox").fill("marguerite");
  await page.getByLabel("Sort by").selectOption("streak");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page).toHaveURL(/q=marguerite&sort=streak/);
  await expect(page.getByText("1 user · Page 1")).toBeVisible();
  await page.getByRole("link", { name: /Alexandria Marguerite/ }).click();
  await expect(page.getByRole("heading", { name: /Alexandria Marguerite/ })).toBeVisible();
  await page.getByRole("link", { name: "Previous month" }).click();
  await expect(page.getByText("November 2026", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Next month" }).click();
  await expect(page.getByText("December 2026", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Send test notification" }).click();
  await expect(page.getByText("Done.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Pause check-ins" }).click();
  await expect(page.getByRole("button", { name: "Resume check-ins" })).toBeVisible();
  await page.getByRole("button", { name: "Resume check-ins" }).click();
  await expect(page.getByRole("button", { name: "Pause check-ins" })).toBeVisible();
  await page.locator("summary").filter({ hasText: "Delete user" }).click();
  const confirmation = page.getByLabel("Type the user's email to confirm");
  await confirmation.fill("wrong@example.test");
  expect(await confirmation.evaluate((input: HTMLInputElement) => input.validity.patternMismatch)).toBe(true);
  await confirmation.fill(sampleEmail);
  expect(await confirmation.evaluate((input: HTMLInputElement) => input.validity.valid)).toBe(true);
  await page.getByRole("button", { name: "Delete user" }).click();
  await expect(page).toHaveURL(/\/admin\/users$/);
  await expect(page.getByText("17 users · Page 1")).toBeVisible();
  await expect(page.getByRole("link", { name: /Alexandria Marguerite/ })).toHaveCount(0);
});

test("only owners can change admin roles", async ({ page, context, baseURL }) => {
  await signIn(context, baseURL, staff);
  await page.goto("/admin/roles");
  await expect(page.getByRole("heading", { name: "Admins" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add admin" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /remove admin/i })).toHaveCount(0);
  await signIn(context, baseURL, owner);
  await page.goto("/admin/roles");
  await expect(page.getByRole("button", { name: `Remove admin ${owner}` })).toHaveCount(0);
  await page.getByLabel("Admin email").fill("new-admin@example.test");
  await page.getByRole("button", { name: "Add admin" }).click();
  const remove = page.getByRole("button", { name: "Remove admin new-admin@example.test" });
  await expect(remove).toBeVisible();
  await remove.click();
  await expect(remove).toHaveCount(0);
});

for (const theme of THEMES) {
  test(`overview in ${theme}`, async ({ page, context, baseURL }) => {
    await signIn(context, baseURL, owner);
    await useTheme(context, baseURL, theme);
    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot(`admin-overview-${theme}.png`, { fullPage: true });
  });
}
