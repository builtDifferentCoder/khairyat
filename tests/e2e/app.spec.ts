import { expect, test } from "@playwright/test";
import { expectNoSeriousA11yViolations, freshEmail, signIn, settle, stabilizeDevNavigation, submitStaleCheckIn, THEMES, useTheme } from "./helpers";

test.beforeEach(async ({ page }) => {
  await stabilizeDevNavigation(page);
});

test("data download follows the signed-in account and never caches", async ({ page, context, baseURL }, info) => {
  expect((await page.request.get("/api/account/export")).status()).toBe(401);
  const email = freshEmail(info, "audit-settings-picker");
  await signIn(context, baseURL, email);
  await page.goto("/settings");
  const button = page.getByRole("button", { name: "Download my data" });
  await expect(button).toBeVisible();
  const response = await page.request.get("/api/account/export?user_id=someone-else");
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect((await response.json()).email).toBe(email);
  await page.route("**/api/account/export", route => route.fulfill({ status: 503 }), { times: 1 });
  await button.click();
  await expect(page.getByText(/download your data/)).toBeVisible();
  const download = page.waitForEvent("download");
  await button.click();
  expect((await download).suggestedFilename()).toBe("khairyat-data.json");
});

test("notification navigation releases the menu and leaves tabs usable", async ({ page, context, baseURL }, info) => {
  await signIn(context, baseURL, freshEmail(info, "audit-settings-picker"));
  await page.goto("/today");
  await page.getByRole("button", { name: "Account menu" }).click();
  await expect(page.locator("[data-app-content]")).toHaveAttribute("inert", "");
  await page.evaluate(() => {
    document.body.style.overflow = "hidden";
    navigator.serviceWorker.dispatchEvent(new MessageEvent("message", {
      origin: location.origin, data: { type: "navigate", url: location.origin + "/looking-out-for" },
    }));
  });
  await expect(page).toHaveURL(/\/looking-out-for$/);
  await expect(page.locator("[inert][data-app-content],dialog[open]")).toHaveCount(0);
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
  const nav = page.getByRole("navigation", { name: "App" });
  await page.getByRole("button", {name:"Account menu"}).click();
  await page.getByRole("menuitem", {name:"Settings"}).click();
  await page.getByRole("button", { name: /^My timezone/ }).click();
  await expect(page.getByRole("combobox")).toBeVisible();
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(page.getByRole("combobox")).toBeHidden();
  await nav.getByRole("link", { name: "Today" }).click();
  await expect(page).toHaveURL(/\/today$/);
});

test("a ChunkLoadError reloads only once", async ({ page, context, baseURL }, info) => {
  await signIn(context, baseURL, freshEmail(info, "audit-settings-picker"));
  await page.addInitScript(() => {
    sessionStorage.setItem("visits", String(Number(sessionStorage.getItem("visits")) + 1));
  });
  await page.goto("/today");
  await settle(page);
  const fail = () => page.evaluate(() => {
    window.dispatchEvent(new ErrorEvent("error", { message: "ChunkLoadError: Loading chunk 42 failed" }));
  });
  await Promise.all([page.waitForEvent("load"), fail()]);
  await settle(page);
  await fail();
  await page.getByRole("button", {name:"Account menu"}).click();
  await page.getByRole("menuitem", {name:"Settings"}).click();
  await expect(page).toHaveURL(/\/settings$/);
  expect(await page.evaluate(() => sessionStorage.getItem("visits"))).toBe("2");
});

test("celebrates a new tier and opens the ladder", async ({ context, baseURL, page }, info) => {
  await signIn(context, baseURL, freshEmail(info, "audit-today-tier"));
  await page.goto("/today");
  await page.getByRole("button", { name: /Yep/ }).click();
  await expect(page.getByText("You've reached Still Breathing.")).toBeVisible();
  await page.getByRole("link", { name: /7\/30 · Still Breathing/ }).click();
  await expect(page.getByRole("progressbar")).toHaveJSProperty("value", 7);
  await expect(page.getByText(/23 more days to Sunriser/)).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: "Today" }).click();
  await expect(page.getByText("You've reached Still Breathing.")).toBeHidden();
});

for (const theme of THEMES) {
  test(`Streaks matches its ${theme} snapshot`, async ({ page, context, baseURL }, info) => {
    await useTheme(context, baseURL, theme);
    await signIn(context, baseURL, freshEmail(info, "audit-streaks"));
    await page.goto("/streaks");
    await expect(page.getByText(/18 more days to Sunriser/)).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot(`streaks-${theme}.png`, { fullPage: true });
  });
}

test("skips the first person and dismisses the warning for seven days", async ({ page, context, baseURL }, info) => {
  await signIn(context, baseURL, freshEmail(info, "audit-setup-skip"));
  await page.goto("/setup/person");
  await page.getByRole("link", { name: "Skip for now" }).click();
  await expect(page).toHaveURL(/\/today$/);
  const warning = page.getByRole("link", { name: /Nobody will be told/ });
  await expect(warning).toHaveAttribute("href", "/people/add");
  await page.getByRole("button", { name: "Dismiss for 7 days" }).click();
  await expect(warning).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("button", { name: /Yep/ })).toBeVisible();
  await expect(warning).toHaveCount(0);
  const cookie = (await context.cookies()).find(item => item.name.startsWith("khairyat-people-"));
  expect(Math.abs(cookie!.expires - Date.now() / 1000 - 604800)).toBeLessThan(60);
  await context.clearCookies({ name: cookie!.name });
  await page.reload();
  await expect(warning).toBeVisible();
});

test("signs in, sets the schedule, adds their first person and checks in", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/welcome");
  await settle(page);
  await page.getByRole("link", { name: "Get started, it's free" }).click();
  await expect(page).toHaveURL(/\/signup$/);
  await page.getByRole("link", { name: "Continue with Google" }).click();
  await expect(page).toHaveURL(/\/setup\/account$/);
  await page.getByLabel("Username", { exact: true }).fill("alex");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page).toHaveURL(/\/setup\/time$/);
  await page.getByLabel("Your name").fill("Alex");
  await page.getByRole("button", { name: /^My timezone/ }).click();
  const search = page.getByRole("combobox", { name: "Search city or country" });
  await expect(search).toBeFocused();
  await search.fill("London");
  await page.getByRole("option", { name: /^London\b/ }).click();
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
  await page.getByRole("link", { name: "People", exact: true }).click();
  await expect(page).toHaveURL(/\/people$/);
  await expect(page.getByText("Zara", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(page.getByText("Waiting", { exact: true }).filter({ visible: true })).toBeVisible();
});

test("explains a failed check-in and allows recovery after a reload", async ({ page, context, baseURL }, info) => {
  await signIn(context, baseURL, freshEmail(info, "audit-today-error"));
  await page.goto("/today");
  await settle(page);
  await submitStaleCheckIn(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  const deadline = page.getByText("Tap by", { exact: true });
  await expect(deadline).toBeVisible();
  expect(await deadline.evaluate((node) => node.getBoundingClientRect().height)).toBeLessThan(40);
  await page.reload();
  await page.getByRole("button", { name: /Yep/ }).click();
  await expect(page.getByRole("heading", { name: "Nice. You're alive." })).toBeVisible();
});

test("edits timezone, time and reminder intervals with keyboard-accessible lists", async ({ page, context, baseURL }, info) => {
  test.setTimeout(60_000);
  await signIn(context, baseURL, freshEmail(info, "audit-settings-picker"));
  await page.goto("/settings");
  await page.getByRole("button", { name: /^My timezone/ }).click();
  const search = page.getByRole("combobox", { name: "Search city or country" });
  await expect(search).toBeFocused();
  await search.fill("Pakistan");
  await expect(page.getByRole("option", { name: /Karachi.*Pakistan.*PKT.*GMT\+5/ })).toBeVisible();
  await search.fill("no timezone by this name");
  await expect(page.getByText(/No matching timezones/)).toBeVisible();
  await search.fill("PKT");
  await search.press("ArrowDown");
  await search.press("Enter");
  const editor = page.locator("#settings-schedule-editor");
  await expect(editor.getByRole("button", { name: /^My timezone.*Karachi/ })).toBeFocused();

  await editor.getByRole("button", { name: /^Ask me at/ }).click();
  const times = page.getByRole("listbox", { name: "Ask me at" });
  await expect(times).toBeFocused();
  await expect(times.getByRole("option")).toHaveCount(96);
  await expect(times.getByRole("option").first()).toHaveText("00:00");
  await expect(times.getByRole("option").last()).toHaveText("23:45");
  const current = times.getByRole("option", { name: "09:00", selected: true });
  await expect(current).toBeInViewport();
  await expect.poll(() => current.evaluate((option) => {
    const list = option.closest("[role=listbox]")!.getBoundingClientRect();
    const row = option.getBoundingClientRect();
    return Math.abs(row.top + row.height / 2 - list.top - list.height / 2);
  })).toBeLessThan(12);
  await expect(page.getByRole("button", { name: "Done", exact: true })).toBeInViewport();
  await times.press("ArrowDown");
  await times.press("Enter");
  await expect(times.getByRole("option", { name: "09:15", selected: true })).toBeVisible();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(editor.getByRole("button", { name: /^Ask me at.*09:15/ })).toBeFocused();

  await editor.getByRole("button", { name: /^Tell my people after/ }).click();
  const alerts = page.getByRole("listbox", { name: "Tell my people after" });
  await expect(alerts.getByRole("option", { name: "After 1 hour 15 minutes", exact: true })).toHaveCount(0);
  await alerts.getByRole("option", { name: "After 2 hours 15 minutes", exact: true }).click();
  await page.getByRole("button", { name: "Done", exact: true }).click();

  await editor.getByRole("button", { name: /^Remind me after/ }).click();
  const reminders = page.getByRole("listbox", { name: "Remind me after" });
  await expect(reminders.getByRole("option", { name: "After 1 hour 15 minutes" })).toBeVisible();
  await expect(reminders.getByRole("option", { name: "After 2 hours 15 minutes", exact: true })).toHaveCount(0);
  await reminders.getByRole("option", { name: "After 1 hour 30 minutes" }).click();
  await page.getByRole("button", { name: "Done", exact: true }).click();

  await editor.getByRole("button", { name: "Save changes" }).click();
  await expect(editor.getByText("Saved.", { exact: true })).toBeVisible();
  await editor.getByRole("button", { name: "Close schedule editor" }).click();
  await expect(page.getByRole("button", { name: /^My timezone/ })).toBeFocused();
  await expect(page.getByRole("button", { name: /^Remind me at.*10:45/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: /^My timezone.*Karachi/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Ask me at.*09:15/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Tell my people after.*11:30/ })).toBeVisible();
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

test("shows tomorrow's first check-in after today's local deadline", async ({ page, context, baseURL }, info) => {
  await signIn(context, baseURL, freshEmail(info, "audit-today-first"));
  await context.grantPermissions(["notifications"]);
  await page.goto("/today");
  await expect(page.getByRole("heading", { name: "Your first check-in" })).toBeVisible();
  await expect(page.getByText(/Good afternoon, Alexandria/)).toBeVisible();
  await expect(page.getByText("Your first 'Still alive?' is tomorrow at 09:00.")).toBeVisible();
  await expect(page.getByText("Karachi time", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Yep/ })).toHaveCount(0);
});

test("shows the completed check-in and next ask after today's local deadline", async ({ page, context, baseURL }, info) => {
  await signIn(context, baseURL, freshEmail(info, "audit-today-after-deadline"));
  await context.grantPermissions(["notifications"]);
  await page.goto("/today");
  await expect(page.getByRole("heading", { name: "You're done for today." })).toBeVisible();
  await expect(page.getByText(/Good evening, Alexandria/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Checked in at 09:12." })).toBeVisible();
  await expect(page.getByText(/Next “Still alive\?” tomorrow at 09:00 Tokyo time/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "This week" })).toBeVisible();
});

test("preserves late check-ins and shows which contacts were alerted", async ({ page, context, baseURL }, info) => {
  await signIn(context, baseURL, freshEmail(info, "audit-today-missed"));
  await page.goto("/today");
  await expect(page.getByText("We told Sara and Bilal at 08:00. Tap Yep to let them know you're fine.")).toBeVisible();
  await page.getByRole("button", { name: /Yep/ }).click();
  await expect(page.getByRole("heading", { name: "You're done for today." })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "You're done for today." })).toBeVisible();
});

test("shows the sidebar at desktop widths and all four tabs on a phone", async ({ page, context, baseURL }, info) => {
  await signIn(context, baseURL, freshEmail(info, "audit-today"));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/today");
  const navigation = page.getByRole("navigation", { name: "App" });
  await expect(navigation.getByRole("link")).toHaveCount(4);
  await expect(page.getByRole("complementary").getByRole("link", { name: "Khairyat" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "My people" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Looking out for" })).toBeVisible();
  const content = await page.locator("[data-app-content]").boundingBox();
  expect(content?.width).toBeGreaterThanOrEqual(1440 * 0.7);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("complementary")).toHaveCount(0);
  await expect(navigation.getByRole("link")).toHaveCount(4);
  await navigation.getByRole("link", { name: "People" }).click();
  await page.getByRole("main").getByRole("link", { name: "Looking out for" }).click();
  await expect(page).toHaveURL(/\/looking-out-for$/);
  await expect(page.getByRole("heading", { name: "Looking out for" })).toBeVisible();
  await expect(navigation.getByRole("link", { name: "People" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("When you accept someone’s invitation, you’ll see their check-ins here.").filter({ visible: true })).toBeVisible();
});

test("gives people a recovery path when browser notifications are blocked", async ({ page, context, baseURL }) => {
  await signIn(context, baseURL, "audit-notifications@example.test");
  await page.addInitScript(() => Object.defineProperty(Notification, "permission", { value: "denied" }));
  await page.goto("/setup/notifications?from=today");
  await settle(page);
  await expect(page.getByRole("heading", { name: "Notifications are blocked for khairyat.com." })).toBeVisible({ timeout: 15_000 });
  await page.getByRole("link", { name: "Continue for now" }).click();
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByRole("link", { name: /Notifications are off/ })).toBeVisible();
});

test("offers eligible nonmembers the Club rules without automatically joining", async ({ page, context, baseURL }, info) => {
  await signIn(context, baseURL, freshEmail(info, "audit-today-unlocked"));
  await page.goto("/today");
  await settle(page);
  await page.getByRole("link", { name: /You've unlocked Yep Club/ }).click();
  await expect(page).toHaveURL(/\/club$/);
  await expect(page.getByLabel("Date of birth", { exact: true })).toBeVisible();
});

test("registers the root worker, saves this device, and requests a test push", async ({ page, context, baseURL, request }, info) => {
  test.setTimeout(60_000);
  await signIn(context, baseURL, freshEmail(info, "audit-notifications"));
  const workerScript = await request.get("/sw.js", { maxRedirects: 0 });
  expect(workerScript.status()).toBe(200);
  expect(workerScript.headers()["content-type"]).toMatch(/javascript/);
  expect(workerScript.headers()["service-worker-allowed"]).toBe("/");
  expect((await request.get("/manifest.webmanifest", { maxRedirects: 0 })).status()).toBe(200);

  await page.addInitScript(() => {
    let permission: NotificationPermission = "default";
    Object.defineProperty(Notification, "permission", { get: () => permission });
    Object.defineProperty(Notification, "requestPermission", {
      value: async () => { permission = "granted"; return permission; },
    });
    const endpoint = "https://fcm.googleapis.com/fcm/send/mock-device";
    let saved: PushSubscription | null = null;
    PushManager.prototype.getSubscription = async () => saved;
    PushManager.prototype.subscribe = async (options) => {
      const key = options?.applicationServerKey;
      if (!options?.userVisibleOnly || !(key instanceof Uint8Array) || key.length !== 65 || key[0] !== 4 || key[1] !== 107) {
        throw new DOMException("Incorrect VAPID key", "InvalidAccessError");
      }
      saved = {
        endpoint, options: { applicationServerKey: Uint8Array.from(key).buffer, userVisibleOnly: true }, expirationTime: null,
        getKey: () => null,
        unsubscribe: async () => { saved = null; return true; },
        toJSON: () => ({ endpoint, keys: { p256dh: "A".repeat(87), auth: "A".repeat(22) } }),
      };
      return saved;
    };
  });

  await page.goto("/settings");
  await settle(page);
  const enable = page.getByRole("button", { name: "Turn on notifications" });
  const send = page.getByRole("button", { name: "Send me a test Still alive?" });
  await enable.click();
  await expect(page.getByText("Notifications are on for this device.")).toBeVisible({ timeout: 20_000 });
  await expect(enable).toHaveCount(0);
  expect(await page.evaluate(async () => (await navigator.serviceWorker.ready).scope)).toBe(new URL("/", baseURL).href);
  const response = page.waitForResponse((item) => new URL(item.url()).pathname === "/api/push/subscriptions" && item.request().method() === "PUT" && !item.request().postDataJSON().checkOnly);
  await send.click();
  expect((await response).status()).toBe(204);
  await expect(page.getByText("Test notification sent. Check this device’s notifications.")).toBeVisible();
  const attempts: string[] = [];
  await page.route("**/api/push/subscriptions", async route => {
    if (route.request().postDataJSON().checkOnly) return route.continue();
    attempts.push(route.request().method());
    if (attempts.length === 1) await route.fulfill({status:410});
    else await route.continue();
  });
  await send.click();
  await expect.poll(() => attempts).toEqual(["PUT", "POST", "PUT"]);
  await expect(enable).toHaveCount(0);
  await expect(page.getByText("Test notification sent. Check this device’s notifications.")).toBeVisible();
});

for (const theme of THEMES) {
  test(`Today is accessible and matches its ${theme} snapshots`, async ({ page, context, baseURL }, info) => {
    await useTheme(context, baseURL, theme);
    await signIn(context, baseURL, `audit-today-${theme}-${info.project.name}@example.test`);
    await page.goto("/today");
    await expect(page.getByRole("heading", { name: "Still alive?" })).toBeVisible();
    await settle(page);
    await expectNoSeriousA11yViolations(page);
    await expect.soft(page).toHaveScreenshot(`today-${theme}.png`, { fullPage: true, maxDiffPixelRatio: 0.01 });

    await context.grantPermissions(["notifications"]);
    await signIn(context, baseURL, `audit-today-done-${theme}-${info.project.name}@example.test`);
    await page.goto("/today");
    await expect(page.getByRole("heading", { name: "Nice. You're alive." })).toBeVisible();
    await settle(page);
    await expectNoSeriousA11yViolations(page);
    await expect(page).toHaveScreenshot(`today-done-${theme}.png`, { fullPage: true, maxDiffPixelRatio: 0.01 });
  });
}
