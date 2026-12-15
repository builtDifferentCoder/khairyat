import { writeFile } from "node:fs/promises";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { freshEmail, seedLinkReview, settle, signIn, stabilizeDevNavigation, THEMES, useTheme as setTheme } from "./helpers";

const tabs = [
  { key: "people", screen: "people", heading: "My people", path: "/people", ready: "[data-people-list]" },
  { key: "invites", screen: "invites", heading: "Invites", path: "/invites", ready: null },
  { key: "club", screen: "club", heading: "The Yep Club", path: "/club", ready: "[data-club-directory]" },
  { key: "settings", screen: "settings", heading: "Settings", path: "/settings", ready: '[aria-controls="settings-schedule-editor"]' },
  { key: "today", screen: "today", heading: "Still alive?", path: "/today", ready: null },
] as const;

test("the shell stays mounted while every tab shows a skeleton or content on Fast 3G", async ({ browser, baseURL }, info) => {
  const production = Boolean(process.env.CI) || process.env.PLAYWRIGHT_PRODUCTION === "1";
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, baseURL,
    ...(process.env.SPEED_VIDEO === "1" ? { recordVideo: { dir: info.outputPath("video"), size: { width: 390, height: 844 } } } : {}),
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await stabilizeDevNavigation(page);
  await signIn(context, baseURL, "audit-speed@example.test");
  await page.goto("/today");
  await expect(page.getByRole("heading", { name: "Still alive?", exact: true })).toBeVisible();
  await settle(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false, latency: 150, downloadThroughput: 1_600_000 / 8, uploadThroughput: 750_000 / 8,
    connectionType: "cellular3g",
  });
  try {
    const performance = [];
    for (const tab of tabs) {
      const timing = page.evaluate(({ key, screen, heading, ready }) => new Promise<{
        feedback: number; content: number; blank: boolean; replaced: boolean; progress: boolean;
      }>((resolve, reject) => {
        const chrome = "[data-app-shell], [data-app-shell] > div > header, [data-app-shell] > aside, [data-app-shell] > aside > nav, .app-mobile-tabs > nav";
        const shell = [...document.querySelectorAll(chrome)];
        const button = `[data-app-tab="${key}"]`;
        function click(event: MouseEvent) {
          if (!(event.target instanceof Element) || !event.target.closest(button)) return;
          document.removeEventListener("click", click, true);
          const start = window.performance.now();
          let feedback = -1;
          let blank = false;
          let replaced = false;
          let progress = Boolean(document.querySelector("[data-navigation-progress][data-active]"));
          function frame() {
            const elapsed = window.performance.now() - start;
            const visible = (element: Element | null | undefined) => {
              if (!element || getComputedStyle(element).visibility !== "visible") return false;
              const box = element.getBoundingClientRect();
              return box.width > 0 && box.height > 0 && box.bottom > 0 && box.top < innerHeight;
            };
            const main = document.querySelector("main");
            const skeleton = main?.querySelector(`[data-route-skeleton="${screen}"]`);
            const title = main?.querySelector("h1");
            const contentReady = !ready || visible(main?.querySelector(ready));
            const complete = visible(title) && title?.textContent?.trim() === heading && contentReady;
            if (feedback < 0 && (visible(skeleton) || complete)) feedback = elapsed;
            blank ||= !visible(main?.querySelector("h1, [data-route-skeleton]"));
            replaced ||= shell.some((node, index) => node !== document.querySelectorAll(chrome)[index]);
            progress ||= Boolean(document.querySelector("[data-navigation-progress][data-active]"));
            if (complete) resolve({ feedback, content: elapsed, blank, replaced, progress });
            else if (elapsed > 5_000) reject(new Error(`${key} content missed the five-second test deadline`));
            else requestAnimationFrame(frame);
          }
          requestAnimationFrame(frame);
        }
        document.addEventListener("click", click, true);
      }), tab);
      await page.locator(`nav:visible [data-app-tab="${tab.key}"]`).click();
      const data = await timing;
      expect(data.feedback, `${tab.path} feedback in milliseconds`).toBeLessThanOrEqual(150);
      expect(data.blank, `${tab.path} showed an empty main area`).toBe(false);
      expect(data.replaced, `${tab.path} replaced the shared app shell`).toBe(false);
      expect(data.progress, `${tab.path} never started the progress bar`).toBe(true);
      if (production) expect(data.content, `${tab.path} content in milliseconds`).toBeLessThanOrEqual(2_000);
      performance.push({ route: tab.path, ...data });
    }
    const file = info.outputPath("speed-tabs.json");
    await writeFile(file, JSON.stringify(performance, null, 2));
    await info.attach("Fast 3G tab timing", { path: file, contentType: "application/json" });
    console.log("Fast 3G tab timing", JSON.stringify(performance));
  } finally {
    await context.close();
  }
});

async function expectSingleSave(page: Page, path: string, button: Locator, success: Locator) {
  await expect(button).toBeEnabled();
  await expect(button).toBeVisible();
  let saveRequests = 0;
  await page.route((url) => url.pathname === path, async (route) => {
    if (route.request().method() === "POST") {
      saveRequests++;
      await new Promise((resolve) => setTimeout(resolve, 600));
    }
    await route.continue();
  });
  const timing = button.evaluate((element: HTMLButtonElement) => new Promise<number>((resolve) => {
    element.addEventListener("click", () => {
      const start = performance.now();
      const observer = new MutationObserver(() => {
        const spinner = element.querySelector("[data-button-spinner]");
        if (element.disabled && spinner?.getClientRects().length) finish();
      });
      const timeout = setTimeout(finish, 2_000);
      function finish() {
        clearTimeout(timeout);
        observer.disconnect();
        resolve(performance.now() - start);
      }
      observer.observe(element, { attributes: true, childList: true, subtree: true });
    }, { capture: true, once: true });
  }));
  await button.click();
  const feedback = await timing;
  expect(feedback, `${path} spinner and disabled state in milliseconds`).toBeLessThanOrEqual(100);
  console.log("Save feedback timing", JSON.stringify({ path, feedback }));
  await button.evaluate((element: HTMLButtonElement) => element.click());
  await expect(success).toBeVisible();
  expect(saveRequests).toBe(1);
}

test("Yep shows a spinner and prevents a second submission while saving", async ({ page, context, baseURL }, info) => {
  await stabilizeDevNavigation(page);
  await signIn(context, baseURL, freshEmail(info, "audit-speed-save"));
  await page.goto("/today");
  await settle(page);
  await expectSingleSave(page, "/today", page.getByRole("button", { name: /Yep/ }), page.getByRole("heading", { name: /Nice|checked|Good/i }));
});

test("Send invite shows a spinner and prevents a second submission while saving", async ({ page, context, baseURL }, info) => {
  await stabilizeDevNavigation(page);
  await signIn(context, baseURL, freshEmail(info, "audit-add-speed"));
  await page.goto("/people/add");
  await settle(page);
  await page.getByLabel("Their name").fill("Alexandria Montgomery Fitzwilliam Turner");
  await page.getByLabel("Their email").fill(freshEmail(info, "invite"));
  await expectSingleSave(page, "/people/add", page.locator("main form button[type=submit]"), page.getByRole("heading", { name: "My people", exact: true }));
});

test("Save changes shows a spinner and prevents a second schedule submission", async ({ page, context, baseURL }, info) => {
  await stabilizeDevNavigation(page);
  await signIn(context, baseURL, freshEmail(info, "audit-speed-settings"));
  await page.goto("/settings");
  await settle(page);
  await page.getByRole("button", { name: /^My timezone/ }).click();
  const search = page.getByRole("combobox", { name: "Search city or country" });
  await search.fill("Karachi");
  await page.getByRole("option", { name: /^Karachi / }).click();
  const editor = page.locator("#settings-schedule-editor");
  await expectSingleSave(page, "/settings", editor.locator("form button[type=submit]"), editor.getByText("Saved.", { exact: true }));
});

test("Accept shows a spinner and prevents a second invitation submission", async ({ page, context, baseURL }, info) => {
  await stabilizeDevNavigation(page);
  await seedLinkReview(context, baseURL, freshEmail(info, "speed-accept").split("@")[0]);
  await page.goto("/invite/review");
  await settle(page);
  await expectSingleSave(page, "/invite/review", page.locator('main button[value="accepted"]'), page.getByRole("heading", { name: "You're one of Ali's people." }));
});

test("captures every loading screen with a slow fixture", async ({ page, context, baseURL }, info) => {
  test.skip(process.env.SPEED_CAPTURE !== "1" || info.project.name !== "mobile-390", "Visual evidence is captured once since this test sets both viewports");
  test.setTimeout(180_000);
  await stabilizeDevNavigation(page);
  const url = baseURL ?? "http://localhost:3100";
  await context.addCookies([{ name: "khairyat-e2e-render-delay", value: "1700", url }]);
  const screens = [
    ["/today", "today", "audit-speed@example.test"],
    ["/people", "people", "audit-speed@example.test"],
    ["/club", "club", "audit-speed@example.test"],
    ["/invites", "invites", "audit-speed@example.test"],
    ["/looking-out-for", "watching", "audit-speed@example.test"],
    ["/settings", "settings", "audit-speed@example.test"],
    ["/people/add", "add-person", "audit-add-speed@example.test"],
    ["/setup/time", "setup-time", "audit-setup-time-speed@example.test"],
    ["/setup/notifications", "setup-push", "audit-setup-notifications-speed@example.test"],
    ["/setup/person", "setup-person", "audit-setup-person-speed@example.test"],
    ["/admin", "admin-overview", "owner-admin@example.test"],
    ["/admin/users", "admin-users", "owner-admin@example.test"],
    ["/admin/users/6c4617b9-4906-4cbb-b301-000000000001", "admin-detail", "owner-admin@example.test"],
    ["/admin/roles", "admin-roles", "owner-admin@example.test"],
    ["/admin/club/settings", "admin-club-settings", "owner-admin@example.test"],
  ] as const;
  for (const [route, screen, email] of screens) {
    await signIn(context, baseURL, email);
    for (const width of [390, 1440]) for (const theme of THEMES) {
      await setTheme(context, baseURL, theme);
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await page.goto(route, { waitUntil: "commit" });
      const skeleton = page.locator(`[data-route-skeleton="${screen}"]`).first();
      await expect(skeleton).toBeVisible({ timeout: 1_200 });
      await page.screenshot({ path: info.outputPath(`skeleton-${screen}-${width}-${theme}.png`), animations: "disabled" });
      await expect(skeleton).not.toBeVisible();
    }
  }
});
