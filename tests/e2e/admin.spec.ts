import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import en from "../../messages/en.json";
import ur from "../../messages/ur.json";
import { LOCALE_COOKIE } from "../../src/i18n/routing";
import { expectNoSeriousA11yViolations, settle, signIn, THEMES, useTheme } from "./helpers";

const t = en.admin;

test("non-admins and signed-out visitors get a 404", async ({ page, context, baseURL }) => {
  expect((await page.goto("/admin"))?.status()).toBe(404);
  await signIn(context, baseURL, "regular@example.test");
  expect((await page.goto("/admin/today"))?.status()).toBe(404);
  expect((await page.request.get("/api/admin/waitlist")).status()).toBe(404);
});

test.describe("manual operations", () => {
  test.beforeEach(async ({ context, baseURL }) => {
    await signIn(context, baseURL, "pilot@example.test");
    await context.addCookies([{ name: "khairyat-admin-test-state", value: randomUUID(), url: baseURL! }]);
  });

  test("the sign-in callback opens the admin overview", async ({ page }) => {
    await page.goto("/auth/callback?code=mock");
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole("heading", { name: t.overviewTitle, level: 1 })).toBeVisible();
  });

  test("an admin revisiting sign-in goes to the overview in their chosen language", async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: LOCALE_COOKIE, value: "ur", url: baseURL! }]);
    await page.goto("/login");
    await expect(page).toHaveURL(/\/ur\/admin$/);
    await expect(page.getByRole("heading", { name: ur.admin.overviewTitle, level: 1 })).toBeVisible();
  });

  test("the admin logo returns to the overview and old family links stay in admin", async ({ page }) => {
    await page.goto("/admin/today");
    await page.getByRole("banner").getByRole("link", { name: `${en.nav.brand} ${t.title}` }).click();
    await expect(page).toHaveURL(/\/admin$/);

    for (const path of ["/", "/dashboard?setup=contacts", "/dashboard/settings", "/dashboard/pricing"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/admin$/);
      await expect(page.getByRole("heading", { name: t.overviewTitle, level: 1 })).toBeVisible();
    }

    await page.goto("/ur/dashboard/settings");
    await expect(page).toHaveURL(/\/ur\/admin$/);
    await expect(page.getByRole("heading", { name: ur.admin.overviewTitle, level: 1 })).toBeVisible();
  });

  test("an admin can sign out from the admin header", async ({ page }) => {
    await page.goto("/admin");
    await page.getByRole("button", { name: en.app.profile }).click();
    await page.getByRole("button", { name: en.settings.account.signOut }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("link", { name: en.nav.signIn })).toBeVisible();
    expect((await page.goto("/admin"))?.status()).toBe(404);
  });

  async function advance(page: Page, minutes: number) {
    const response = await page.request.post("/api/admin/test-clock", { data: minutes });
    expect(response.status()).toBe(204);
    await page.reload();
  }

  test("mark a queued check-in sent, record no reply, then record fine after the reminder", async ({ page }) => {
    await page.goto("/admin/today");
    await expect(page.getByText(t.manual, { exact: true })).toBeVisible();
    await expect(page.getByText(t.kind.checkin, { exact: true })).toBeVisible();
    const href = await page.getByRole("link", { name: t.openWhatsapp }).getAttribute("href");
    expect(new URL(href!).pathname).toBe("/12025550101");
    expect(new URL(href!).searchParams.get("text")).toContain("Good morning, Mom!");
    await page.getByRole("button", { name: t.markSent }).click();
    await expect(page.getByText(t.status.sent)).toBeVisible();
    await page.getByRole("button", { name: t.none, exact: true }).click();
    await expect(page.getByText(t.noReplyRecorded)).toBeVisible();
    await advance(page, 120);
    await expect(page.getByText(t.kind.reminder, { exact: true })).toBeVisible();
    await page.getByRole("button", { name: t.fine, exact: true }).click();
    await expect(page.getByText(t.status.replied_ok)).toBeVisible();
    await expect(page.getByText(t.kind.reminder, { exact: true })).toHaveCount(0);
    await advance(page, 180);
    await expect(page.getByText(t.kind.missed, { exact: true })).toHaveCount(0);
    await expect(page.getByText(t.kind.backup, { exact: true })).toHaveCount(0);
  });

  test("Need help queues a family alert with an acknowledgement link immediately", async ({ page }) => {
    await page.goto("/admin/today");
    await page.getByRole("button", { name: t.markSent }).click();
    await expect(page.getByText(t.status.sent)).toBeVisible();
    await page.getByRole("button", { name: t.help, exact: true }).click();
    await expect(page.getByText(t.status.needs_help)).toBeVisible();
    await expect(page.getByText(t.kind.help, { exact: true })).toBeVisible();
    await expect(page.getByText(/Checked, all good/)).toBeVisible();
  });

  test("the waitlist export is an authenticated CSV download", async ({ page }) => {
    const res = await page.request.get("/api/admin/waitlist");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("text/csv");
    expect(await res.text()).toContain('"Hassan","hassan@example.test"');
  });

  for (const theme of THEMES) {
    for (const [name, path, heading] of [
      ["overview", "/admin", t.overviewTitle], ["today", "/admin/today", t.toSend], ["accounts", "/admin/accounts", t.accounts],
      ["account", "/admin/accounts/67d012e9-2cc9-4974-be6c-d6f646e2e4f3", "Sara"], ["waitlist", "/admin/waitlist", t.waitlist],
    ] as const) {
      for (const locale of ["en", "ur"] as const) test(`${name} has accessible ${locale} ${theme} layout`, async ({ page, context, baseURL }) => {
        await useTheme(context, baseURL, theme);
        await page.goto(locale === "en" ? path : `/ur${path}`);
        const headings = { overview: ur.admin.overviewTitle, today: ur.admin.toSend, accounts: ur.admin.accounts, account: "Sara", waitlist: ur.admin.waitlist };
        await expect(page.getByRole("heading", { name: locale === "en" ? heading : headings[name], level: 1 })).toBeVisible();
        await settle(page);
        await expectNoSeriousA11yViolations(page);
        await expect(page).toHaveScreenshot(`admin-${name}-${locale === "en" ? "" : "ur-"}${theme}.png`, { fullPage: true });
      });
    }
  }
});
