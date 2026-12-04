import { createHmac } from "node:crypto";
import { expect, test } from "@playwright/test";
import en from "../../messages/en.json";
import ur from "../../messages/ur.json";
import { expectNoSeriousA11yViolations, settle, THEMES, useTheme } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.goto("/dev/whatsapp");
  await expect(page.getByRole("heading", { name: "WhatsApp simulator" })).toBeVisible();
  await page.getByRole("button", { name: "Start morning" }).click();
  await expect(page.getByRole("heading", { name: "Check-in", exact: true })).toBeVisible();
});

test("fine on time skips the reminder and contact alerts", async ({ page }) => {
  await page.getByRole("button", { name: "I'm fine" }).click();
  await expect(page.getByText("Thank you. We recorded your check-in.")).toBeVisible();
  await page.getByRole("button", { name: "+240 min", exact: true }).click();
  await expect(page.getByText("2026-12-02 13:00")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Reminder", exact: true })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Missed check-in alert" })).toHaveCount(0);
});

test("fine after a reminder skips contact alerts", async ({ page }) => {
  await page.getByRole("button", { name: "+120 min", exact: true }).click();
  const reminder = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Reminder", exact: true }) });
  await reminder.getByRole("button", { name: "I'm fine" }).click();
  await expect(page.getByText("Thank you. We recorded your check-in.")).toBeVisible();
  await page.getByRole("button", { name: "+120 min", exact: true }).click();
  await expect(page.getByText("2026-12-02 13:00")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Missed check-in alert" })).toHaveCount(0);
});

test("a missed check-in can be acknowledged once and stops the backup", async ({ page }) => {
  await page.getByRole("button", { name: "+240 min", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Missed check-in alert" })).toHaveCount(2);
  await page.getByRole("link", { name: "Checked, all good" }).first().click();
  await expect(page.getByRole("heading", { name: en.ack.title.replace("{name}", "Mom") })).toBeVisible();
  await expectNoSeriousA11yViolations(page);
  const link = page.url();
  // A GET alone leaves the token available for the person receiving the alert.
  await page.reload();
  await page.getByRole("button", { name: "Checked, all good" }).click();
  await expect(page.getByRole("heading", { name: en.ack.confirmedTitle })).toBeVisible();
  await expectNoSeriousA11yViolations(page);
  await page.goto(link);
  await expect(page.getByRole("heading", { name: en.ack.unavailableTitle })).toBeVisible();
  await expectNoSeriousA11yViolations(page);
  await page.goto("/dev/whatsapp");
  await page.getByRole("button", { name: "+60 min", exact: true }).click();
  await expect(page.getByText("2026-12-02 14:00")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Backup contact alert" })).toHaveCount(0);
});

test("need help immediately reaches all contacts and confirms the reply", async ({ page }) => {
  await page.getByRole("button", { name: "Need help", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Need help alert" })).toHaveCount(2);
  await expect(page.getByRole("heading", { name: "Thank-you" })).toBeVisible();
  await expect(page.getByText("2026-12-02 09:00")).toBeVisible();
});

test("an unacknowledged alert reaches the backup at +5 hours", async ({ page }) => {
  for (const [minutes, at] of [[120, "11:00"], [120, "13:00"], [60, "14:00"]] as const) {
    await page.getByRole("button", { name: `+${minutes} min`, exact: true }).click();
    await expect(page.getByText(`2026-12-02 ${at}`)).toBeVisible();
  }
  await expect(page.getByRole("heading", { name: "Backup contact alert" })).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "+12025550103" }).locator(".."))
    .toContainText("Backup contact alert");
});

test("the real route handlers enforce authentication and use the isolated mock", async ({ page }) => {
  const webhook = "/api/whatsapp/webhook";
  const cron = "/api/cron/tick";
  const verified = await page.request.get(`${webhook}?hub.mode=subscribe&hub.verify_token=simulator-e2e-verify&hub.challenge=123`);
  expect(verified.status()).toBe(200);
  expect(await verified.text()).toBe("123");
  expect((await page.request.get(`${webhook}?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=123`)).status()).toBe(403);
  const body = '{"entry":[]}';
  const sig = `sha256=${createHmac("sha256", "simulator-e2e-app").update(body).digest("hex")}`;
  expect((await page.request.post(webhook, { data: body })).status()).toBe(403);
  expect((await page.request.post(webhook, { data: body, headers: { "x-hub-signature-256": sig } })).status()).toBe(200);
  expect((await page.request.post(cron)).status()).toBe(401);
  const requests = await Promise.all([1, 2].map(() => page.request.post(cron, { headers: { "x-cron-secret": "simulator-e2e-cron" } })));
  for (const response of requests) expect(await response.json()).toEqual({ state: "ok" });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Check-in", exact: true })).toHaveCount(1);
});

for (const locale of ["en", "ur"] as const) {
  for (const theme of THEMES) {
    test(`simulator layout (${locale}, ${theme})`, async ({ page, context, baseURL }) => {
      const copy = locale === "en" ? en : ur;
      await useTheme(context, baseURL, theme);
      await page.goto(locale === "en" ? "/dev/whatsapp" : "/ur/dev/whatsapp");
      await expect(page.getByRole("heading", { name: copy.dev.sim })).toBeVisible();
      if (locale === "ur") await page.getByRole("button", { name: copy.dev.start }).click();
      await expect(page.getByRole("heading", { name: copy.admin.kind.checkin, exact: true })).toBeVisible();
      await page.addStyleTag({ content: "nextjs-portal { display: none; }" });
      await settle(page);
      await expectNoSeriousA11yViolations(page);
      await expect(page).toHaveScreenshot(`dev-whatsapp-${locale}-${theme}.png`, { fullPage: true });
    });
  }
}
