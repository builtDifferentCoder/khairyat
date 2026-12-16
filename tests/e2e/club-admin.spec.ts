import { expect, test } from "@playwright/test";
import { freshEmail, settle, signIn, stabilizeDevNavigation, THEMES, useTheme as setTheme } from "./helpers";

const owner = "owner-admin@example.test";
const sampleId = "6c4617b9-4906-4cbb-b301-000000000001";
const reportId = "5c4617b9-4906-4cbb-b301-000000000001";
const reportPath = `/admin/club?view=reports&report=${reportId}`;

test.beforeEach(async ({ page, context, baseURL }, info) => {
  await stabilizeDevNavigation(page);
  await signIn(context, baseURL, owner);
  await context.addCookies([{ name: "khairyat-e2e-admin", value: `club-admin-${freshEmail(info).split("@")[0]}`, url: baseURL! }]);
});

test("keeps moderation and attached evidence behind admin access", async ({ page, context, baseURL }) => {
  await context.clearCookies({ name: "khairyat-admin" });
  await signIn(context, baseURL, "ordinary@example.test");
  await page.goto(reportPath);
  await expect(page.getByRole("heading", { name: /page not found/i })).toBeVisible();
  await expect(page.getByText("Unverified, supplied by reporter")).toHaveCount(0);
  await signIn(context, baseURL, owner);
  await page.goto("/admin/club");
  await page.getByRole("link", { name: "Reports", exact: true }).click();
  await page.getByRole("link", { name: /Harassment/ }).click();
  await expect(page.getByText("Unverified, supplied by reporter")).toBeVisible();
  await expect(page.getByText("This line was included with the report.")).toBeVisible();
  await expect(page.getByRole("link", { name: /view chat/i })).toHaveCount(0);
  const action = page.getByLabel("Moderation action");
  await action.selectOption("ban-account");
  const confirmation = page.getByRole("checkbox", { name: /I confirm that this member/ });
  await expect(confirmation).toHaveAttribute("required");
  await expect(confirmation).not.toBeChecked();
  await action.selectOption("suspend");
  await page.getByLabel("Suspension in days").fill("12");
  const note = page.getByRole("textbox", { name: "Required note" });
  await expect(note).toHaveAttribute("required");
  await note.fill("Reviewed the attached transcript.");
  await page.getByRole("button", { name: "Save moderation action" }).click();
  await expect(page.getByText("No open reports.")).toBeVisible();
  await expect(page.getByText("Suspended", { exact: true })).toBeVisible();
  await page.goto(`/admin/users/${sampleId}?tab=club`);
  await expect(page.getByRole("heading", { name: "Yep Club", exact: true })).toBeVisible();
  await expect(page.getByText("Reviewed the attached transcript.", { exact: true })).toBeVisible();
  await expect(page.getByText("This line was included with the report.")).toHaveCount(0);
});

test("shows review flags, past winners and Club history in the user popup", async ({ page }) => {
  await page.goto("/admin/club?view=flagged");
  await expect(page.getByText(/Country and timezone differ/)).toBeVisible();
  await page.getByRole("link", { name: "Leaderboard", exact: true }).click();
  await page.getByRole("navigation", { name: "Leaderboard weeks" }).getByRole("link", { name: /Dec.*7/ }).click();
  await expect(page.getByText("Ring badge", { exact: true })).toBeVisible();
  await page.goto("/admin/users");
  await page.getByRole("link", { name: /Alexandria Marguerite/ }).click();
  const dialog = page.getByRole("dialog", { name: /Alexandria Marguerite/ });
  await expect(dialog.getByRole("heading", { name: "Yep Club", exact: true })).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "Recent country detections" })).toBeVisible();
  await expect(dialog.getByText("This line was included with the report.")).toHaveCount(0);
});

test("discloses Club rules and data retention in Terms and Privacy", async ({ page }) => {
  await page.goto("/terms");
  await expect(page.getByText(/You must be 18 or older to join/)).toBeVisible();
  await expect(page.getByText(/We detect your country from your connection.*We don't store your IP address/)).toBeVisible();
  await expect(page.getByText(/transcripts 30 days after the report is resolved/)).toBeVisible();
  await page.goto("/privacy");
  await expect(page.getByText(/We use your connection to estimate your country/)).toBeVisible();
  await expect(page.getByText(/transcripts 30 days after a report is resolved/)).toBeVisible();
  await expect(page.getByText(/hashed network and account details/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Cookies and your browser" })).toBeVisible();
});

for (const theme of THEMES) {
  test(`Club moderation overview in ${theme}`, async ({ page, context, baseURL }) => {
    await setTheme(context, baseURL, theme);
    await page.goto("/admin/club");
    await expect(page.getByRole("heading", { name: "Yep Club admin" })).toBeVisible();
    await expect(page.getByText("Keep rate")).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot(`club-admin-overview-${theme}.png`, { fullPage: true });
  });
}

test("shows the Club admin skeleton while the account is loading", async ({ page, context, baseURL }, info) => {
  test.skip(process.env.SPEED_CAPTURE !== "1" || info.project.name !== "mobile-390", "Capture both viewports once");
  test.setTimeout(60_000);
  await context.addCookies([{ name: "khairyat-e2e-render-delay", value: "1700", url: baseURL! }]);
  for (const width of [390, 1440]) for (const theme of THEMES) {
    await setTheme(context, baseURL, theme);
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.goto("/admin/club", { waitUntil: "commit" });
    const skeleton = page.locator('[data-route-skeleton="admin-club"]').first();
    await expect(skeleton).toBeVisible({ timeout: 1200 });
    await page.screenshot({ path: info.outputPath(`skeleton-admin-club-${width}-${theme}.png`), animations: "disabled" });
    await expect(page.getByRole("heading", { name: "Yep Club admin" })).toBeVisible();
    await expect(skeleton).not.toBeVisible();
  }
});
