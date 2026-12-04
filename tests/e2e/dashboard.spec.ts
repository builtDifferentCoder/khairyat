import { expect, test, type Page } from "@playwright/test";
import en from "../../messages/en.json";
import ur from "../../messages/ur.json";
import { expectNoSeriousA11yViolations, freshEmail, settle, signIn, THEMES, useTheme } from "./helpers";

// Supabase is never called: the e2e server runs with the test-only sign-in (a cookie) and
// in-memory stores, with the clock fixed at 2026-12-02 10:30 UTC (playwright.config.ts).
// "demo…" users start with a week of check-ins and two alerts (src/lib/dashboard/memory-store.ts).

const DEMO = "demo@example.test";

/** Runs onboarding through the UI: plan → parent → contacts → Finish. */
async function onboard(page: Page, { plan = "Basic", contacts = ["Sara"] }: { plan?: "Basic" | "Family"; contacts?: string[] } = {}) {
  await page.goto("/dashboard");
  await page.getByRole("radio", { name: new RegExp(`^${plan}`) }).check();
  await page.getByRole("button", { name: en.onboarding.plan.submit }).click();

  await expect(page.getByRole("heading", { name: en.onboarding.parent.title })).toBeVisible();
  await page.getByLabel(en.parentForm.name).fill("Mom");
  await page.getByLabel(en.parentForm.whatsapp).fill("0300 1234567");
  await page.getByRole("button", { name: en.onboarding.parent.submit }).click();

  await expect(page.getByRole("heading", { name: en.onboarding.contacts.title })).toBeVisible();
  for (const [i, name] of contacts.entries()) {
    await page.getByLabel(en.contactForm.name, { exact: true }).fill(name);
    await page.getByLabel(en.contactForm.whatsapp, { exact: true }).fill(`+44 7911 12345${i}`);
    await page.getByRole("button", { name: en.contactForm.add }).click();
    await expect(page.getByRole("list", { name: "Alert contacts for Mom" }).getByText(name)).toBeVisible();
  }
  await page.getByRole("link", { name: en.onboarding.contacts.finish }).click();
  await expect(page.getByRole("heading", { name: en.onboarding.complete.title })).toBeVisible();
  await page.getByRole("link", { name: en.onboarding.complete.dashboard }).click();
  await expect(page.getByRole("heading", { level: 1, name: en.dashboard.title })).toBeVisible();
}

test.describe("signed out", () => {
  for (const path of ["/dashboard", "/dashboard/settings", "/dashboard/pricing"]) {
    test(`${path} redirects to /login`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login$/);
      await expect(page.getByRole("heading", { level: 1, name: en.login.title })).toBeVisible();
    });
  }

  test("the Urdu dashboard redirects to the Urdu login", async ({ page }) => {
    await page.goto("/ur/dashboard");
    await expect(page).toHaveURL(/\/ur\/login$/);
    await expect(page.getByRole("heading", { level: 1, name: ur.login.title })).toBeVisible();
  });
});

test.describe("login", () => {
  test("Continue with Google has its logo and matches the centered email field", async ({ page }) => {
    await page.goto("/login");
    const google = page.getByRole("link", { name: en.login.google });
    await expect(google).toBeVisible();
    await expect(google.locator('img[src="/google.svg"]')).toBeVisible();
    const googleBox = await google.boundingBox();
    const emailBox = await page.getByLabel(en.login.email).boundingBox();
    expect(googleBox!.y).toBeLessThan(emailBox!.y);
    expect(googleBox!.width).toBe(emailBox!.width);
    expect(googleBox!.x + googleBox!.width / 2).toBeCloseTo(page.viewportSize()!.width * (page.viewportSize()!.width >= 768 ? 0.75 : 0.5), 0);
  });

  test("an invalid email is flagged", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel(en.login.email).fill("not-an-email");
    await page.getByRole("button", { name: en.login.submit }).click();
    await expect(page.getByLabel(en.login.email)).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByText(en.login.errors.email)).toBeVisible();
  });

  test("a valid email shows 'check your inbox', and can start again", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel(en.login.email).fill("ayesha@example.com");
    await page.getByRole("button", { name: en.login.submit }).click();
    const sent = page.getByRole("main").getByRole("status");
    await expect(sent).toContainText(en.login.sent.title);
    await expect(sent).toContainText("ayesha@example.com");
    await page.getByRole("button", { name: en.login.sent.again }).click();
    await expect(page.getByLabel(en.login.email)).toBeVisible();
  });

  test("an expired link shows a clear message", async ({ page }) => {
    await page.goto("/login?error=link");
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(en.login.errors.link);
  });

  test("sign-in from the homepage starts onboarding and shows the account profile", async ({ page, isMobile }) => {
    await page.goto("/");
    await page.getByRole("link", { name: en.nav.signIn }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.getByRole("link", { name: en.login.google }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole("heading", { name: en.onboarding.plan.title })).toBeVisible();
    await settle(page);
    if (isMobile) await page.getByRole("button", { name: en.app.nav, exact: true }).click();
    const sidebar = page.getByRole("navigation", { name: en.app.nav });
    await expect(sidebar.getByRole("link", { name: en.app.dashboard })).toHaveAttribute("aria-current", "page");
    const profile = sidebar.getByRole("button", { name: en.app.profile });
    const email = sidebar.getByText(/google-.+@example\.test/);
    await expect(profile).toHaveText("G");
    await expect(email).toBeHidden();
    await expect(sidebar.getByRole("button", { name: en.settings.account.signOut })).toBeHidden();
    if (isMobile) {
      await profile.tap();
    } else {
      const settings = sidebar.getByRole("link", { name: en.app.settings });
      await profile.hover();
      await expect(email).toBeVisible();
      await settings.hover();
      await expect(email).toBeHidden();
      await profile.click();
      await settings.hover();
    }
    await expect(profile).toHaveAttribute("aria-expanded", "true");
    await expect(email).toBeVisible();
    await page.getByRole("heading", { name: en.onboarding.plan.title }).click();
    await expect(profile).toHaveAttribute("aria-expanded", "false");
    await expect(email).toBeHidden();

    await profile.focus();
    await page.keyboard.press("Enter");
    await expect(email).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(sidebar.getByRole("button", { name: en.settings.account.signOut })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(email).toBeHidden();
    await expect(profile).toBeFocused();

    await page.goto("/");
    const avatar = page.getByRole("link", { name: en.nav.account });
    await expect(avatar).toHaveText("G");
    await expect(avatar).toHaveAttribute("href", "/dashboard");
    await expect(page.getByRole("link", { name: en.nav.signIn })).toHaveCount(0);
  });

  test("a signed-in visitor going to /login lands on the dashboard", async ({ page, context, baseURL }, testInfo) => {
    await signIn(context, baseURL, freshEmail(testInfo));
    await page.goto("/login");
    await expect(page).toHaveURL(/\/dashboard$/);
  });
});

test.describe("onboarding", () => {
  test("happy path: plan, parent, contacts, then the dashboard", async ({ page, context, baseURL }, testInfo) => {
    await signIn(context, baseURL, freshEmail(testInfo));
    await page.goto("/dashboard");
    await expect(page.getByRole("list", { name: en.onboarding.steps.label })).toBeVisible();
    await expect(page.getByRole("radio", { name: /^Basic/ })).toBeChecked();

    await onboard(page, { plan: "Family", contacts: ["Sara", "Bilal"] });

    await expect(page.getByText(en.dashboard.notLive.title)).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Mom" })).toBeVisible();
    await expect(page.getByText(en.dashboard.week.empty)).toBeVisible();
    await expect(page.getByText(en.dashboard.alerts.empty)).toBeVisible();
    // Today shows the next check-in time (in mono), not colour alone.
    await expect(page.getByText(en.dashboard.status.scheduled)).toBeVisible();
  });

  test("the parent form checks the number before moving on", async ({ page, context, baseURL }, testInfo) => {
    await signIn(context, baseURL, freshEmail(testInfo));
    await page.goto("/dashboard");
    await page.getByRole("button", { name: en.onboarding.plan.submit }).click();
    await page.getByLabel(en.parentForm.name).fill("Mom");
    await page.getByLabel(en.parentForm.whatsapp).fill("0300 12");
    await page.getByRole("button", { name: en.onboarding.parent.submit }).click();
    await expect(page.getByLabel(en.parentForm.whatsapp)).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByLabel(en.parentForm.name)).toHaveValue("Mom");
  });
});

test.describe("dashboard", () => {
  test("shows today, the last 7 days and recent alerts", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL, DEMO);
    await page.goto("/dashboard");
    const today = page.locator("[data-status]").filter({ hasText: en.dashboard.status.replied_ok }).first();
    await expect(today).toContainText("09:12");
    const week = page.getByRole("list", { name: en.dashboard.week.title });
    await expect(week.getByRole("listitem")).toHaveCount(7);
    await expect(week).toContainText(en.dashboard.weekStatus.missed);
    await expect(page.getByText("6/7 replied")).toBeVisible();
    await expect(page.getByText(en.dashboard.alerts.checked)).toBeVisible();
    await expect(page.getByText(en.dashboard.alerts.pending)).toBeVisible();
  });
});

test.describe("settings", () => {
  test("shows only a centered spinner in the dashboard content while switching tabs", async ({ page, context, baseURL, isMobile }) => {
    await signIn(context, baseURL, DEMO);

    const settingsPrefetch = page.waitForResponse((response) =>
      new URL(response.url()).pathname === "/dashboard/settings" &&
      !!response.request().headers()["next-router-segment-prefetch"]?.endsWith("/__PAGE__"),
    );
    let loadingNavigation = false;
    let finishNavigation!: () => void;
    const pending = new Promise<void>((resolve) => { finishNavigation = resolve; });
    await page.route((url) => url.pathname === "/dashboard/settings", async (route) => {
      const headers = route.request().headers();
      if (loadingNavigation && headers.rsc === "1" && !headers["next-router-prefetch"] && !headers["next-router-segment-prefetch"]) {
        await pending;
      }
      await route.continue();
    });

    await page.goto("/dashboard");
    if (isMobile) await page.getByRole("button", { name: en.app.nav, exact: true }).click();
    await (await settingsPrefetch).finished();
    const footer = page.getByRole("contentinfo");
    await expect(footer).toBeVisible();
    loadingNavigation = true;
    try {
      await page.getByRole("link", { name: en.app.settings, exact: true }).click();
      const loader = page.getByRole("status").filter({ hasText: en.app.loading });
      await expect(loader).toBeVisible();
      await expect(footer).toBeHidden();

      const content = await page.locator("#main").boundingBox();
      const spinner = await loader.boundingBox();
      expect(spinner!.x + spinner!.width / 2).toBeCloseTo(content!.x + content!.width / 2, 0);
      expect(spinner!.y + spinner!.height / 2).toBeCloseTo(content!.y + content!.height / 2, 0);
    } finally {
      finishNavigation();
    }
    await expect(page.getByRole("heading", { name: en.settings.title, exact: true })).toBeVisible();
    await expect(footer).toBeVisible();
  });

  test("edits the parent's times, with the order checked", async ({ page, context, baseURL, isMobile }, testInfo) => {
    await signIn(context, baseURL, freshEmail(testInfo));
    await onboard(page);
    const menu = page.getByRole("button", { name: en.app.nav, exact: true });
    if (isMobile) await menu.click();
    await page.getByRole("link", { name: en.app.settings }).click();
    const section = page.getByRole("region", { name: "Mom" });

    await section.getByLabel(en.parentForm.alert).fill("100");
    await section.getByRole("button", { name: en.parentForm.save }).click();
    await expect(section.getByText(en.formErrors.reminderBeforeAlert)).toBeVisible();

    await section.getByLabel(en.parentForm.checkinTime).fill("08:30");
    await section.getByLabel(en.parentForm.reminder).fill("60");
    await section.getByLabel(en.parentForm.alert).fill("180");
    await section.getByLabel(en.parentForm.backup).fill("240");
    await section.getByRole("button", { name: en.parentForm.save }).click();
    await expect(section.getByRole("status")).toHaveText(en.parentForm.saved);

    await page.reload();
    await expect(section.getByLabel(en.parentForm.reminder)).toHaveValue("60");
    await expect(section.getByLabel(en.parentForm.backup)).toHaveValue("240");
    if (isMobile) await menu.click();
    await page.getByRole("link", { name: en.app.dashboard }).click();
    await expect(page.getByText("Check-in at 08:30")).toBeVisible();
  });

  test("edits, reorders and removes contacts", async ({ page, context, baseURL }, testInfo) => {
    await signIn(context, baseURL, freshEmail(testInfo));
    await onboard(page, { plan: "Family", contacts: ["Sara", "Bilal", "Khalid"] });
    await page.goto("/dashboard/settings");
    const list = page.getByRole("list", { name: "Alert contacts for Mom" });
    await expect(list.getByRole("listitem")).toHaveCount(3);
    await expect(list.getByRole("listitem").last()).toContainText(en.contactForm.backup);

    await list.getByRole("button", { name: "Edit Sara" }).click();
    await list.getByLabel(en.contactForm.name, { exact: true }).fill("Sara Khan");
    await list.getByRole("button", { name: en.contactForm.save }).click();
    await expect(list.getByText("Sara Khan")).toBeVisible();

    await list.getByRole("button", { name: "Move Khalid up" }).click();
    await expect(list.getByRole("listitem").nth(1)).toContainText("Khalid");
    await expect(list.getByRole("listitem").last()).toContainText("Bilal");

    await list.getByRole("button", { name: "Remove Khalid" }).click();
    await expect(list.getByRole("listitem")).toHaveCount(2);
    await expect(list.getByText("Khalid")).toHaveCount(0);
  });

  test("plan limits: Basic covers one parent and two contacts", async ({ page, context, baseURL }, testInfo) => {
    await signIn(context, baseURL, freshEmail(testInfo));
    await onboard(page, { plan: "Basic", contacts: ["Sara"] });
    await page.goto("/dashboard/settings");
    await expect(page.getByRole("region", { name: en.settings.addParent.title })).toContainText(
      "Your plan covers one parent.",
    );

    // Two tabs: the second still shows the add form when the first reaches the limit,
    // so the server's own check is what refuses it.
    const second = await context.newPage();
    await second.goto("/dashboard/settings");
    const add = async (p: Page, name: string) => {
      const form = p.getByRole("region", { name: en.contactForm.add });
      await form.locator("summary").click();
      await form.getByLabel(en.contactForm.name, { exact: true }).fill(name);
      await form.getByLabel(en.contactForm.whatsapp, { exact: true }).fill("+44 7911 123459");
      await form.getByRole("button", { name: en.contactForm.add }).click();
    };
    await add(page, "Bilal");
    await expect(page.getByText("Your plan covers 2 alert contacts for each parent.").first()).toBeVisible();
    await add(second, "Khalid");
    await expect(second.getByRole("main").getByRole("alert")).toHaveText("Your plan covers 2 alert contacts for each parent.");
    await second.reload();
    await expect(second.getByRole("list", { name: "Alert contacts for Mom" }).getByRole("listitem")).toHaveCount(2);
  });

  test("delete my account needs the email typed, then removes everything", async ({ page, context, baseURL }, testInfo) => {
    const email = freshEmail(testInfo);
    await signIn(context, baseURL, email);
    await onboard(page);
    await page.goto("/dashboard/settings");
    const section = page.getByRole("region", { name: en.settings.delete.title });
    const button = section.getByRole("button", { name: en.settings.delete.submit });
    await expect(button).toBeDisabled();
    await section.getByLabel(en.settings.delete.confirmLabel).fill("someone-else@example.test");
    await expect(button).toBeDisabled();
    await section.getByLabel(en.settings.delete.confirmLabel).fill(email);
    await expect(button).toBeEnabled();
    await button.click();

    await expect(page).toHaveURL(/\/login\?status=deleted$/);
    await expect(page.getByRole("main").getByRole("status")).toHaveText(en.login.deleted);
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login$/);

    // Signing in again with the same email starts from scratch.
    await signIn(context, baseURL, email);
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: en.onboarding.plan.title })).toBeVisible();
  });

  test("the header highlights each page and signs out to the homepage", async ({ page, context, baseURL, isMobile }, testInfo) => {
    await signIn(context, baseURL, freshEmail(testInfo));
    await page.goto("/dashboard/settings");
    const menu = page.getByRole("button", { name: en.app.nav, exact: true });
    if (isMobile) await menu.click();
    const sidebar = page.getByRole("navigation", { name: en.app.nav });
    await expect(sidebar.getByRole("link", { name: en.app.settings })).toHaveAttribute("aria-current", "page");

    await sidebar.getByRole("link", { name: en.app.pricing }).click();
    await expect(page.getByRole("heading", { name: en.app.pricing })).toBeVisible();
    if (isMobile) await menu.click();
    await expect(sidebar.getByRole("link", { name: en.app.pricing })).toHaveAttribute("aria-current", "page");
    await sidebar.getByRole("button", { name: en.app.profile }).click();
    await sidebar.getByRole("button", { name: en.settings.account.signOut }).click();
    await expect(page).toHaveURL(`${baseURL}/`);
    await expect(page.getByRole("link", { name: en.nav.signIn })).toBeVisible();
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe("accessibility", () => {
  for (const theme of THEMES) {
    test(`login, onboarding, dashboard and settings have no serious violations (${theme})`, async (
      { page, context, baseURL },
      testInfo,
    ) => {
      test.setTimeout(60_000);
      await useTheme(context, baseURL, theme);
      await page.goto("/login");
      await expectNoSeriousA11yViolations(page);
      await page.getByLabel(en.login.email).fill("ayesha@example.com");
      await page.getByRole("button", { name: en.login.submit }).click();
      await expect(page.getByRole("main").getByRole("status")).toBeVisible();
      await expectNoSeriousA11yViolations(page);

      await signIn(context, baseURL, freshEmail(testInfo));
      await page.goto("/dashboard");
      await expectNoSeriousA11yViolations(page); // step 1
      await page.getByRole("button", { name: en.onboarding.plan.submit }).click();
      await expect(page.getByRole("heading", { name: en.onboarding.parent.title })).toBeVisible();
      await expectNoSeriousA11yViolations(page); // step 2
      await page.getByLabel(en.parentForm.name).fill("Mom");
      await page.getByLabel(en.parentForm.whatsapp).fill("0300 1234567");
      await page.getByRole("button", { name: en.onboarding.parent.submit }).click();
      await expect(page.getByRole("heading", { name: en.onboarding.contacts.title })).toBeVisible();
      await expectNoSeriousA11yViolations(page); // step 3

      await signIn(context, baseURL, DEMO);
      await page.goto("/dashboard");
      await expectNoSeriousA11yViolations(page);
      await page.goto("/dashboard/settings");
      await expectNoSeriousA11yViolations(page);
      await page.goto("/ur/dashboard");
      await expectNoSeriousA11yViolations(page);
    });
  }
});

test.describe("visual snapshots", () => {
  for (const locale of ["en", "ur"] as const) {
    const prefix = locale === "en" ? "" : "/ur";
    const copy = locale === "en" ? en : ur;
    const demo = locale === "en" ? DEMO : "demo-ur@example.test";
    for (const theme of THEMES) {
      test(`login (${locale}, ${theme})`, async ({ page, context, baseURL }) => {
        await useTheme(context, baseURL, theme);
        await page.goto(`${prefix}/login`);
        await settle(page);
        await expectNoSeriousA11yViolations(page);
        await expect(page).toHaveScreenshot(`login-${locale}-${theme}.png`, { fullPage: true });
        await page.getByLabel(copy.login.email).fill("sara@example.test");
        await page.getByRole("button", { name: copy.login.submit }).click();
        await expect(page.getByRole("heading", { name: copy.login.sent.title })).toBeVisible();
        await settle(page);
        await expectNoSeriousA11yViolations(page);
        await expect(page).toHaveScreenshot(`login-sent-${locale}-${theme}.png`, { fullPage: true });
      });

      test(`onboarding (${locale}, ${theme})`, async ({ page, context, baseURL }, testInfo) => {
        test.setTimeout(60_000);
        await useTheme(context, baseURL, theme);
        await signIn(context, baseURL, `setup-${freshEmail(testInfo)}`);
        await page.goto(`${prefix}/dashboard`);
        await expect(page.getByRole("list", { name: (locale === "en" ? en : ur).onboarding.steps.label })).toBeVisible();
        await settle(page);
        await expectNoSeriousA11yViolations(page);
        await expect(page).toHaveScreenshot(`onboarding-${locale}-${theme}.png`, { fullPage: true });
        await page.getByRole("button", { name: copy.onboarding.plan.submit }).click();
        await expect(page.getByRole("heading", { name: copy.onboarding.parent.title })).toBeVisible();
        await settle(page);
        await expectNoSeriousA11yViolations(page);
        await expect(page).toHaveScreenshot(`onboarding-parent-${locale}-${theme}.png`, { fullPage: true });
        await page.getByLabel(copy.parentForm.name).fill(locale === "en" ? "Mom" : "امی");
        await page.getByLabel(copy.parentForm.whatsapp).fill("0300 1234567");
        await page.getByRole("button", { name: copy.onboarding.parent.submit }).click();
        await expect(page.getByRole("heading", { name: copy.onboarding.contacts.title })).toBeVisible();
        await settle(page);
        await expectNoSeriousA11yViolations(page);
        await expect(page).toHaveScreenshot(`onboarding-contacts-${locale}-${theme}.png`, { fullPage: true });
        await page.getByLabel(copy.contactForm.name, { exact: true }).fill(locale === "en" ? "Sara" : "سارہ");
        await page.getByLabel(copy.contactForm.whatsapp).fill("+44 7911 123450");
        await page.getByRole("button", { name: copy.contactForm.add }).click();
        await page.getByRole("link", { name: copy.onboarding.contacts.finish }).click();
        await expect(page.getByRole("heading", { name: copy.onboarding.complete.title })).toBeVisible();
        await settle(page);
        await expectNoSeriousA11yViolations(page);
        await expect(page).toHaveScreenshot(`onboarding-done-${locale}-${theme}.png`, { fullPage: true });
      });

      test(`dashboard (${locale}, ${theme})`, async ({ page, context, baseURL }) => {
        await useTheme(context, baseURL, theme);
        await signIn(context, baseURL, demo);
        await page.goto(`${prefix}/dashboard`);
        await expect(page.getByRole("heading", { level: 2, name: locale === "en" ? "Mom" : "امی" })).toBeVisible();
        await settle(page);
        await expectNoSeriousA11yViolations(page);
        await expect(page).toHaveScreenshot(`dashboard-${locale}-${theme}.png`, { fullPage: true });
      });

      for (const route of ["settings", "pricing"] as const) {
        test(`${route} (${locale}, ${theme})`, async ({ page, context, baseURL }) => {
          await useTheme(context, baseURL, theme);
          await signIn(context, baseURL, demo);
          await page.goto(`${prefix}/dashboard/${route}`);
          await expect(page.getByRole("heading", { name: copy.app[route], level: 1 })).toBeVisible();
          await settle(page);
          await expectNoSeriousA11yViolations(page);
          await expect(page).toHaveScreenshot(`${route}-${locale}-${theme}.png`, { fullPage: true });
        });
      }
    }
  }
});
