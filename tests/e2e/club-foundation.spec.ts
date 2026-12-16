import { expect, test } from "@playwright/test";
import { expectNoSeriousA11yViolations, freshEmail, settle, signIn, stabilizeDevNavigation, THEMES, useTheme } from "./helpers";

test.beforeEach(async ({ page }) => { await stabilizeDevNavigation(page); });

test("keeps the Club locked with only two accepted people", async ({ page, context, baseURL }, info) => {
  await signIn(context, baseURL, freshEmail(info, "club-locked"));
  await page.goto("/club");
  await expect(page.getByText("2 of 3 people accepted")).toBeVisible();
  await expect(page.getByLabel("Date of birth", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("main").getByRole("link", { name: "My people", exact: true })).toHaveAttribute("href", "/people");
});

test("requires an adult birth date and rules consent", async ({ page, context, baseURL }, info) => {
  await signIn(context, baseURL, freshEmail(info, "club-join"));
  await page.goto("/club");
  await expect(page.getByText("Showing as: Somewhere (detected from your connection)")).toBeVisible();
  await expect(page.locator('form [name="country"]')).toHaveCount(0);
  await page.getByLabel("Date of birth", { exact: true }).fill("2018-12-14");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Join the Yep Club" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "You must be 18 or older" })).toBeVisible();
  await page.getByLabel("Date of birth", { exact: true }).fill("1997-12-14");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Join the Yep Club" }).click();
  await expect(page.getByRole("link", { name: "Everyone" })).toBeVisible();
});

test("requests, reports and blocks from the directory", async ({ page, context, baseURL }, info) => {
  await signIn(context, baseURL, freshEmail(info, "club-grid"));
  await page.goto("/club");
  const directory = page.getByRole("list", { name: "Everyone", exact: true });
  const brazil = directory.getByRole("listitem").filter({ hasText: "Brazil" });
  await brazil.getByRole("button", { name: "Send request" }).click();
  await expect(brazil.getByText("Request sent", { exact: true })).toBeVisible();
  await brazil.getByRole("button", { name: "Report B", exact: true }).click();
  const report = page.getByRole("dialog", { name: "Report B" });
  await report.getByLabel("Reason").selectOption("money");
  await report.getByRole("button", { name: "Report", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Report sent." })).toBeVisible();
  await brazil.getByRole("button", { name: "Block B" }).click();
  await expect(brazil).toHaveCount(0);
});

test("shows only the requester's letter and country in the request card", async ({ page, context, baseURL }, info) => {
  await signIn(context, baseURL, freshEmail(info, "club-request"));
  await page.goto("/club?view=requests");
  const card = page.getByRole("article");
  await expect(card.getByRole("heading", { name: "M wants a Ghost Room with you." })).toBeVisible();
  await expect(card.getByText("Canada", { exact: true })).toBeVisible();
  await card.getByRole("button", { name: "Not now" }).click();
  await expect(card).toHaveCount(0);
});

test("requires admin access and confirmation to save Club settings", async ({ page, context, baseURL }, info) => {
  await signIn(context, baseURL, freshEmail(info, "club-grid"));
  expect((await page.goto("/admin/club/settings"))?.status()).toBe(404);
  await signIn(context, baseURL, "owner-admin@example.test");
  await context.addCookies([{ name: "khairyat-e2e-admin", value: freshEmail(info, "club-settings"), url: baseURL! }]);
  await page.goto("/admin/club/settings");
  await page.getByLabel("Yep Club enabled").uncheck();
  await page.getByLabel("Ghost Room enabled").uncheck();
  await page.getByLabel("I confirm these changes to the Club settings.").check();
  await page.getByRole("button", { name: "Save Club settings" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved.");
  await page.reload();
  await expect(page.getByLabel("Ghost Room enabled")).not.toBeChecked();
  const club = page.getByLabel("Yep Club enabled");
  const rooms = page.getByLabel("Ghost Room enabled");
  const confirm = page.getByLabel("I confirm these changes to the Club settings.");
  const save = page.getByRole("button", { name: "Save Club settings" });
  await expect(club).not.toBeChecked();
  await club.check();
  await rooms.check();
  await page.getByLabel("Requests per day").fill("12");
  await page.getByLabel("Blocked terms, one per line").fill("example");
  await confirm.check();
  await confirm.evaluate((input: HTMLInputElement) => {
    input.form!.addEventListener("formdata", (event) => event.formData.delete("confirm"), { once: true });
  });
  await save.click();
  await expect(page.locator("form").getByRole("alert")).toHaveText("Check the form and try again.");
  await expect(confirm).not.toBeChecked();
  await expect(club).toBeChecked();
  await expect(rooms).toBeChecked();
  await expect(page.getByLabel("Requests per day")).toHaveValue("12");
  await expect(page.getByLabel("Blocked terms, one per line")).toHaveValue("example");
  await confirm.check();
  await save.click();
  await expect(page.getByRole("status")).toHaveText("Saved.");
  await page.reload();
  await expect(club).toBeChecked();
  await expect(rooms).toBeChecked();
});

for (const theme of THEMES) {
  for (const screen of [
    { name: "club", route: "/club" },
    { name: "club-join", route: "/club" },
    { name: "club-requests", route: "/club?view=requests" },
    { name: "club-settings", route: "/admin/club/settings" },
  ]) {
    test(`${screen.name} matches its ${theme} snapshot`, async ({ page, context, baseURL }, info) => {
      await useTheme(context, baseURL, theme);
      const seed = freshEmail(info, screen.name);
      if (screen.name === "club-settings") {
        await signIn(context, baseURL, "owner-admin@example.test");
        await context.addCookies([{ name: "khairyat-e2e-admin", value: seed, url: baseURL! }]);
      } else {
        await signIn(context, baseURL, "audit-" + seed);
      }
      await page.goto(screen.route);
      await settle(page);
      await expectNoSeriousA11yViolations(page);
      await expect(page).toHaveScreenshot(`${screen.name}-${theme}.png`, { fullPage: true, maxDiffPixelRatio: 0.001 });
    });
  }
}
