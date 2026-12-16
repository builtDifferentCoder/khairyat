import { expect, test } from "@playwright/test";
import { freshEmail, settle, signIn, stabilizeDevNavigation, THEMES, useTheme } from "./helpers";

const owner = "owner-admin@example.test";
const sampleEmail = "alexandria.marguerite.fitzgerald.anderson@example.test";
const sampleId = "6c4617b9-4906-4cbb-b301-000000000001";

test.beforeEach(async ({ page, context, baseURL }, info) => {
  if (!process.env.CI && info.title.startsWith("overview in ")) {
    await page.routeWebSocket(/\/_next\/hmr(?:\?|$)/, () => {});
  } else {
    await stabilizeDevNavigation(page);
  }
  await context.addCookies([{
    name: "khairyat-e2e-admin", value: freshEmail(info).split("@")[0], url: baseURL ?? "http://localhost:3100",
  }]);
});

test("uses a separate sign-in and hides admin from ordinary accounts", async ({ page, context, baseURL }) => {
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Khairyat admin" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Email" })).toBeVisible();
  await expect(page.getByRole("link", { name: /google/i })).toHaveCount(0);
  await signIn(context, baseURL, "ordinary@example.test");
  await page.getByLabel("Email").fill(owner);
  await page.getByLabel("Password").fill("not-the-test-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await page.getByLabel("Email").fill(owner);
  await page.getByLabel("Password").fill(process.env.E2E_ADMIN_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  expect((await context.cookies()).find(c => c.name === "khairyat-admin")).toMatchObject({ httpOnly: true, sameSite: "Strict" });
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByLabel("Password")).toBeVisible();
  expect((await context.cookies()).some(c => c.name === "khairyat-e2e-user")).toBe(true);
  for (const route of ["/admin/club", "/admin/users", `/admin/users?user=${sampleId}`, `/admin/users/${sampleId}`, "/admin/roles"]) {
    expect((await page.goto(route))?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: /page not found/i })).toBeVisible();
  }
});

test("opens user details in a popup and requires the exact email before deleting", async ({ page, context, baseURL }) => {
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
  const user = page.getByRole("link", { name: /Alexandria Marguerite/ });
  const dialog = page.getByRole("dialog", { name: /Alexandria Marguerite/ });
  const close = dialog.getByRole("button", { name: "Close user details" });
  await user.click();
  await expect(dialog).toBeVisible();
  await expect(close).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(user).toBeFocused();
  await user.press("Enter");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("link", { name: "Previous month" }).click();
  await expect(dialog.getByText("November 2026", { exact: true })).toBeVisible();
  await dialog.getByRole("link", { name: "Next month" }).click();
  await expect(dialog.getByText("December 2026", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Send test notification" }).click();
  await expect(dialog.getByText("Done.", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Pause check-ins" }).click();
  await expect(dialog.getByRole("button", { name: "Resume check-ins" })).toBeVisible();
  await dialog.getByRole("button", { name: "Resume check-ins" }).click();
  await expect(dialog.getByRole("button", { name: "Pause check-ins" })).toBeVisible();
  await dialog.locator("summary").filter({ hasText: "Delete user" }).click();
  const confirmation = dialog.getByLabel("Type the user's email to confirm");
  const remove = dialog.getByRole("button", { name: "Permanently delete user" });
  await expect(remove).toBeDisabled();
  await confirmation.fill("wrong@example.test");
  expect(await confirmation.evaluate((input: HTMLInputElement) => input.validity.patternMismatch)).toBe(true);
  await expect(remove).toBeDisabled();
  await confirmation.fill(sampleEmail);
  await expect(remove).toBeEnabled();
  await confirmation.evaluate((input: HTMLInputElement) => {
    input.form?.addEventListener("formdata", (event) => {
      event.formData.set("confirm", "wrong@example.test");
    }, { once: true });
  });
  await remove.click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await expect(dialog).toBeVisible();
  await confirmation.fill(sampleEmail);
  await remove.click();
  await expect(page).toHaveURL(/\/admin\/users\?q=marguerite&sort=streak&deleted=1$/);
  await expect(page.getByRole("status")).toHaveText("The user was permanently deleted.");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("searchbox")).toBeFocused();
  await expect(page.getByText("0 users · Page 1")).toBeVisible();
  await page.goto("/admin/users");
  await expect(page.getByText("17 users · Page 1")).toBeVisible();
  await expect(user).toHaveCount(0);
});

test("shows members and streaks without role management", async ({ page, context, baseURL }) => {
  await signIn(context, baseURL, owner);
  await context.addCookies([{name: "khairyat-e2e-admin", value: "club-admin-members", url: baseURL!}]);
  await page.goto("/admin");
  await page.getByRole("link", {name:"Yep Club", exact:true}).click();
  await page.getByRole("link", {name:"Members", exact:true}).click();
  await page.locator('a[href*="tab=club"]').click();
  await expect(page.getByRole("heading", {name:"Yep Club", exact:true})).toBeVisible();
  await page.getByRole("link", {name:"Profile", exact:true}).click();
  await expect(page.getByText("Best streak")).toBeVisible();
  await expect(page.getByText("Admins", {exact:true})).toHaveCount(0);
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
