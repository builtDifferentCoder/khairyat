import { expect, test } from "@playwright/test";
import { expectNoSeriousA11yViolations, settle, stabilizeDevNavigation, THEMES, useTheme } from "./helpers";

test.beforeEach(async ({ page }) => { await stabilizeDevNavigation(page); });

test("signup checks availability and requires the final four characters of the one-time key", async ({ page }) => {
  await page.goto("/signup");
  await settle(page);
  await page.getByLabel("Your name").fill("Alexandria Marguerite Fitzgerald Anderson");
  await page.getByLabel("Username").fill("sam@example.test");
  const password = page.getByLabel("Password", { exact: true });
  await password.fill("Example only!42");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Hide password" }).click();
  await expect(password).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByLabel("Username")).toBeFocused();
  await expect(page.getByText(/instead of your email/)).toBeVisible();
  await expect(password).toHaveValue("Example only!42");
  await page.getByLabel("Username").fill("taken");
  await expect(page.getByText("That username is taken.")).toBeVisible();
  await page.getByLabel("Username").fill("SUNNYHAMZA");
  await expect(page.getByText(/Available\./)).toBeVisible();
  await page.getByLabel("Password", { exact: true }).fill("password123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "less common" })).toContainText("less common");
  await page.getByLabel("Password", { exact: true }).fill("Example only!42");
  await page.getByRole("button", { name: "Create account" }).click();
  const key = await page.locator("[data-recovery-key]").innerText();
  const next = page.getByRole("button", { name: /saved it/ });
  await expect(next).toBeDisabled();
  const download = page.waitForEvent("download");
  await page.getByText("Download .txt").click();
  expect((await download).suggestedFilename()).toBe("khairyat-recovery-key.txt");
  await page.getByLabel(/last 4/).fill(key.slice(-4));
  await next.click();
  await expect(page).toHaveURL(/\/setup\/time$/);
});

test("password login redirects guest pages before rendering and signs out via the menu", async ({ page }) => {
  await page.goto("/login");
  await settle(page);
  await page.getByLabel("Username").fill("SunnyHamza");
  await page.getByLabel("Password", { exact: true }).fill("Example only!42");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/today$/);
  for (const path of ["/", "/login", "/signup", "/welcome", "/recover"]) {
    const response = await page.goto(path);
    expect(response?.request().redirectedFrom()?.url()).toBe(new URL(path, page.url()).href);
    await expect(page).toHaveURL(/\/today$/);
  }
  const button = page.getByRole("button", { name: "Account menu" });
  await button.click();
  await expect(page.getByText("@sunnyhamza")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(button).toBeFocused();
  await button.click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page.getByRole("link", { name: "Sign in" }).first()).toBeVisible();
});

test("new Google users choose a username without a recovery key", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "Continue with Google" }).click();
  await expect(page).toHaveURL(/\/setup\/account$/);
  await settle(page);
  await expect(page.getByLabel("Your name")).toHaveValue("Hamza");
  await page.getByLabel("Username").fill("googleuser");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/setup\/time$/);
});

test("recovery replaces the key and settings require the current password to rotate it", async ({ page }) => {
  await page.goto("/recover");
  await settle(page);
  await page.getByLabel("Username").fill("sunnyhamza");
  await page.getByLabel("Recovery key").fill("KHR-7Q4M-X2PA-9LDT-K8VW-2345-6789");
  await page.getByLabel("New password").fill("Example only!42");
  await page.getByRole("button", { name: "Reset your password" }).click();
  const key = await page.locator("[data-recovery-key]").innerText();
  await page.getByLabel(/last 4/).fill(key.slice(-4));
  await page.getByRole("button", { name: /saved it/ }).click();
  await expect(page).toHaveURL(/\/login$/);
  await settle(page);
  await page.getByLabel("Username").fill("sunnyhamza");
  await page.getByLabel("Password", { exact: true }).fill("Example only!42");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/today$/);
  await page.goto("/settings");
  await settle(page);
  await page.getByText("Account and security", { exact: true }).click();
  await page.locator("summary").filter({ hasText: "Make a new recovery key" }).click();
  const current = page.getByLabel("Current password");
  const rotate = page.getByRole("button", { name: "Make a new recovery key" });
  await current.fill("incorrect");
  await rotate.click();
  await expect(page.getByText("Username or password is wrong")).toBeVisible();
  await current.fill("Example only!42");
  await rotate.click();
  await expect(page.locator("[data-recovery-key]")).toBeVisible();
  expect(await page.locator("[data-recovery-key]").innerText()).not.toBe(key);
});

test("saves the selected theme across pages and reloads", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Appearance" }).click();
  await page.getByRole("menuitemradio", { name: "Dark" }).click();
  await page.getByRole("link", { name: "Sign in" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

for (const theme of THEMES) {
  test(`sign-in accessibility and layout (${theme})`, async ({ page, context, baseURL }) => {
    await useTheme(context, baseURL, theme);
    await page.goto("/login");
    await settle(page);
    await expectNoSeriousA11yViolations(page);
    await expect.soft(page).toHaveScreenshot(`login-${theme}.png`, { fullPage: true, maxDiffPixelRatio: 0.01 });
    for (const path of ["signup", "recover"]) {
      await page.goto("/" + path);
      await settle(page);
      await expectNoSeriousA11yViolations(page);
      await expect(page).toHaveScreenshot(`${path}-${theme}.png`, { fullPage: true });
    }
  });
}
