import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import en from "../../messages/en.json";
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
    expect(new URL(href!).searchParams.get("text")).toContain("Hello Ammi");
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
      ["overview", "/admin", t.overviewTitle], ["today", "/admin/today", t.today], ["accounts", "/admin/accounts", t.accounts],
      ["account", "/admin/accounts/67d012e9-2cc9-4974-be6c-d6f646e2e4f3", "Sara"], ["waitlist", "/admin/waitlist", t.waitlist],
    ] as const) {
      test(`${name} has accessible ${theme} layout`, async ({ page, context, baseURL }) => {
        await useTheme(context, baseURL, theme);
        await page.goto(path);
        await expect(page.getByRole("heading", { name: heading, level: 1 })).toBeVisible();
        await settle(page);
        await expectNoSeriousA11yViolations(page);
        await expect(page).toHaveScreenshot(`admin-${name}-${theme}.png`, { fullPage: true });
      });
    }
  }
});
