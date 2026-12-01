import { expect, test, type Page } from "@playwright/test";
import { expectNoSeriousA11yViolations } from "./helpers";

// The e2e server runs with WAITLIST_FAKE_STORE=1: sign-ups go to an in-memory store, never to Supabase.

async function fill(page: Page, email: string, whatsapp = "0300 1234567", country = "Pakistan") {
  const form = page.locator("#waitlist");
  await form.getByLabel("Your name").fill("Ayesha Khan");
  await form.getByLabel("Your email").fill(email);
  await form.getByLabel("Your WhatsApp number").fill(whatsapp);
  await form.getByLabel("Where do you live?").selectOption(country);
  await form.getByLabel("Where does your parent live?").fill("Lahore");
  return form;
}

function uniqueEmail(testInfo: { project: { name: string }; title: string }) {
  return `e2e-${testInfo.project.name}-${testInfo.title.replace(/\W+/g, "-")}-${Date.now()}@example.com`.toLowerCase();
}

test.describe("waitlist sign-up", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/#waitlist");
  });

  test("happy path shows the success message", async ({ page }, testInfo) => {
    const form = await fill(page, uniqueEmail(testInfo));
    await form.getByRole("button", { name: "Join the waitlist" }).click();
    await expect(form.getByRole("status")).toHaveText(
      "You’re on the list. We’ll message you on WhatsApp when Khairiyat opens in your area.",
    );
  });

  test("the same email twice gets a friendly message and keeps the form filled", async ({ page }, testInfo) => {
    const email = uniqueEmail(testInfo);
    let form = await fill(page, email);
    await form.getByRole("button", { name: "Join the waitlist" }).click();
    await expect(form.getByRole("status")).toBeVisible();

    await page.reload();
    form = await fill(page, email);
    await form.getByRole("button", { name: "Join the waitlist" }).click();
    await expect(form.getByRole("alert")).toContainText("already on the list");
    await expect(form.getByLabel("Your email")).toHaveValue(email);
  });

  test("an invalid phone number is rejected by the server", async ({ page }, testInfo) => {
    const form = await fill(page, uniqueEmail(testInfo), "0300 12");
    await form.getByRole("button", { name: "Join the waitlist" }).click();
    await expect(form.getByLabel("Your WhatsApp number")).toHaveAttribute("aria-invalid", "true");
    await expect(form.getByLabel("Your name")).toHaveValue("Ayesha Khan");
  });

  test("missing fields are flagged before submitting", async ({ page }) => {
    const form = page.locator("#waitlist");
    await form.getByRole("button", { name: "Join the waitlist" }).click();
    for (const label of ["Your name", "Your email", "Your WhatsApp number", "Where do you live?"]) {
      await expect(form.getByLabel(label)).toHaveAttribute("aria-invalid", "true");
    }
    await expect(form.getByLabel("Where does your parent live?")).toHaveAttribute("aria-invalid", "true");
  });

  test("error states have no serious accessibility violations", async ({ page }) => {
    await page.locator("#waitlist").getByRole("button", { name: "Join the waitlist" }).click();
    await expectNoSeriousA11yViolations(page);
  });
});
