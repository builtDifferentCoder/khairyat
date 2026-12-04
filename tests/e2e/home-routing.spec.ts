import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import en from "../../messages/en.json";
import { freshEmail, signIn } from "./helpers";

// Exercise browser history with Chromium's normal back/forward cache enabled.
test.use({ launchOptions: {
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  ignoreDefaultArgs: ["--disable-back-forward-cache"],
} });

test("browser Back returns a signed-in customer to their dashboard", async ({ page, baseURL }) => {
  const home = await page.goto("/");
  expect(home?.headers()["cache-control"]).toContain("no-store");
  await expect(page.getByRole("link", { name: en.nav.signIn })).toBeVisible();
  await page.goto("/auth/google");
  await expect(page).toHaveURL(`${baseURL}/dashboard`);

  const restored = await page.goBack({ waitUntil: "commit" });
  expect(restored?.request().redirectedFrom()?.url()).toBe(`${baseURL}/`);
  await expect(page).toHaveURL(`${baseURL}/dashboard`);
  await expect(page.getByRole("heading", { name: en.onboarding.plan.title })).toBeVisible();
});

test("browser Back returns a signed-in admin to the admin overview", async ({ page, context, baseURL }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: en.nav.signIn })).toBeVisible();
  await signIn(context, baseURL, "pilot@example.test");
  await context.addCookies([{ name: "khairyat-admin-test-state", value: randomUUID(), url: baseURL! }]);
  await page.goto("/auth/callback?code=mock");
  await expect(page).toHaveURL(`${baseURL}/admin`);

  const restored = await page.goBack({ waitUntil: "commit" });
  expect(restored?.request().redirectedFrom()?.url()).toBe(`${baseURL}/`);
  await expect(page).toHaveURL(`${baseURL}/admin`);
  await expect(page.getByRole("heading", { name: en.admin.overviewTitle })).toBeVisible();
});

test("direct home links and the logo return a signed-in customer to the dashboard", async ({ page, context, baseURL }, testInfo) => {
  await signIn(context, baseURL, freshEmail(testInfo));
  await page.goto("/");
  await expect(page).toHaveURL(`${baseURL}/dashboard`);

  await page.goto("/dashboard/settings");
  await page.getByRole("banner").getByRole("link", { name: en.nav.brand }).click();
  await expect(page).toHaveURL(`${baseURL}/dashboard`);

  await page.goto("/ur");
  await expect(page).toHaveURL(`${baseURL}/ur/dashboard`);
});
