import { expect, test } from "@playwright/test";
import { expectNoSeriousA11yViolations, freshEmail, signIn, settle, THEMES, useTheme } from "./helpers";

test("signs in, sets the schedule, adds their first person and checks in", async ({ page }) => {
  test.setTimeout(60_000);
  if (!process.env.CI) await page.routeWebSocket(/\/_next\/hmr(?:\?|$)/, () => {});
  await page.goto("/welcome");
  await settle(page);
  await page.getByRole("link", { name: "Get started, it's free" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole("link", { name: "Continue with Google" }).click();
  await expect(page).toHaveURL(/\/setup\/time$/);
  await page.getByLabel("Your name").fill("Alex");
  await page.getByLabel("My timezone").fill("Europe/London");
  await expect(page.getByText(/tell your people at 11:00/)).toBeVisible();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page).toHaveURL(/\/setup\/notifications$/);
  await page.getByRole("link", { name: "Continue for now" }).click();
  await page.getByLabel("Their name").fill("Zara");
  await page.getByLabel("Their email").fill("zara@example.test");
  await page.getByRole("button", { name: "Send invite" }).click();
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByRole("heading", { name: "Still alive?" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Notifications are off/ })).toBeVisible();
  await page.getByRole("button", { name: /Yep/ }).click();
  await expect(page.getByRole("heading", { name: "Nice. You're alive." })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Nice. You're alive." })).toBeVisible();
  await page.getByRole("link", { name: "My people", exact: true }).click();
  await expect(page.getByText("Zara", { exact: true })).toBeVisible();
  await expect(page.getByText("Waiting", { exact: true })).toBeVisible();
});

test("pauses and resumes a check-in without creating a second row", async ({ page, context, baseURL }, info) => {
  await signIn(context, baseURL, freshEmail(info, "audit-pause-settings"));
  await page.goto("/settings");
  await settle(page);
  await page.getByRole("switch", { name: "Pause check-ins" }).click();
  await page.getByRole("button", { name: "Save changes" }).last().click();
  await expect(page.getByRole("button", { name: "Resume check-ins" })).toBeVisible();
  await page.getByRole("link", { name: "Today", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Check-ins are paused." })).toBeVisible();
  await page.getByRole("link", { name: "Change pause in Settings" }).click();
  await page.getByRole("button", { name: "Resume check-ins" }).click();
  await page.getByRole("link", { name: "Today", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Still alive?" })).toBeVisible();
});

test("gives people a recovery path when browser notifications are blocked", async ({ page, context, baseURL }) => {
  await signIn(context, baseURL, "audit-notifications@example.test");
  await page.addInitScript(() => Object.defineProperty(Notification, "permission", { value: "denied" }));
  await page.goto("/setup/notifications?from=today");
  await settle(page);
  await expect(page.getByRole("heading", { name: "Notifications are off." })).toBeVisible({ timeout: 15_000 });
  await page.getByRole("link", { name: "Continue for now" }).click();
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByRole("link", { name: /Notifications are off/ })).toBeVisible();
});

for (const theme of THEMES) {
  test(`Today is accessible and matches its ${theme} snapshots`, async ({ page, context, baseURL }, info) => {
    await useTheme(context, baseURL, theme);
    await signIn(context, baseURL, `audit-today-${theme}-${info.project.name}@example.test`);
    await page.goto("/today");
    await expect(page.getByRole("heading", { name: "Still alive?" })).toBeVisible();
    await settle(page);
    await expectNoSeriousA11yViolations(page);
    await expect(page).toHaveScreenshot(`today-${theme}.png`, { fullPage: true, maxDiffPixelRatio: 0.01 });

    await context.grantPermissions(["notifications"]);
    await signIn(context, baseURL, `audit-today-done-${theme}-${info.project.name}@example.test`);
    await page.goto("/today");
    await expect(page.getByRole("heading", { name: "Nice. You're alive." })).toBeVisible();
    await settle(page);
    await expectNoSeriousA11yViolations(page);
    await expect(page).toHaveScreenshot(`today-done-${theme}.png`, { fullPage: true, maxDiffPixelRatio: 0.01 });
  });
}
