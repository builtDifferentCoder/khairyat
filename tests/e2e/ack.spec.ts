import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import en from "../../messages/en.json";
import ur from "../../messages/ur.json";
import { expectNoSeriousA11yViolations, settle, signIn, THEMES, useTheme } from "./helpers";

for (const locale of ["en", "ur"] as const) {
  const prefix = locale === "en" ? "" : "/ur";
  const copy = locale === "en" ? en : ur;

  for (const theme of THEMES) {
    test(`acknowledgement screens (${locale}, ${theme})`, async ({ page, context, baseURL }) => {
      test.setTimeout(60_000);
      await useTheme(context, baseURL, theme);
      await signIn(context, baseURL, "pilot@example.test");
      await context.addCookies([{ name: "khairyat-admin-test-state", value: randomUUID(), url: baseURL! }]);

      await page.goto("/admin/today");
      await page.getByRole("button", { name: en.admin.markSent }).click();
      await expect(page.getByText(en.admin.status.sent, { exact: true })).toBeVisible();
      expect((await page.request.post("/api/admin/test-clock", { data: 240 })).status()).toBe(204);
      await page.reload();
      const send = page.getByRole("link", { name: en.admin.openWhatsapp });
      await expect(send).toHaveCount(1);
      const text = new URL((await send.getAttribute("href"))!).searchParams.get("text")!;
      const ackPath = new URL(text.split(" ").at(-1)!).pathname;

      await page.goto(`${prefix}${ackPath}`);
      await expect(page.getByRole("heading", { name: copy.ack.title.replace("{name}", "Mom") })).toBeVisible();
      await settle(page);
      await expectNoSeriousA11yViolations(page);
      await expect(page).toHaveScreenshot(`ack-${locale}-${theme}.png`, { fullPage: true });

      await page.getByRole("button", { name: copy.ack.confirm }).click();
      await expect(page.getByRole("heading", { name: copy.ack.confirmedTitle })).toBeVisible();
      await settle(page);
      await expectNoSeriousA11yViolations(page);
      await expect(page).toHaveScreenshot(`ack-done-${locale}-${theme}.png`, { fullPage: true });

      await page.reload();
      await expect(page.getByRole("heading", { name: copy.ack.unavailableTitle })).toBeVisible();
      await settle(page);
      await expectNoSeriousA11yViolations(page);
      await expect(page).toHaveScreenshot(`ack-unavailable-${locale}-${theme}.png`, { fullPage: true });
    });
  }
}
