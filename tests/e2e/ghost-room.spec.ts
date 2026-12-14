import { expect, test, type Browser, type BrowserContext } from "@playwright/test";
import { expectNoSeriousA11yViolations, settle, signIn, stabilizeDevNavigation, THEMES, useTheme as setTheme } from "./helpers";

const peerA = "33000000-1234-4000-a000-000000000002";
const peerB = "33000000-1234-4000-a000-000000000001";
const time = Date.parse("2026-12-12T08:42:00Z");
const room = (peer: string) => `/club/ghost/${peer}`;
const buddy = `/club/buddy?peer=${peerB}`;

async function clock(contexts: BrowserContext[], baseURL: string, now: number) {
  await Promise.all(contexts.map((context) => context.addCookies([{ name: "khairyat-ghost-clock", value: String(now), url: baseURL }])));
}

async function withRoom(browser: Browser, baseURL: string, run: string, scenario: (session: {
  a: Awaited<ReturnType<BrowserContext["newPage"]>>; b: Awaited<ReturnType<BrowserContext["newPage"]>>; contexts: BrowserContext[]; seed: string;
}) => Promise<void>) {
  const seed = `${run}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const contexts = await Promise.all([browser.newContext({ baseURL }), browser.newContext({ baseURL })]);
  try {
    const [a, b] = await Promise.all(contexts.map((context) => context.newPage()));
    await Promise.all([stabilizeDevNavigation(a), stabilizeDevNavigation(b), clock(contexts, baseURL, time),
      signIn(contexts[0], baseURL, `ghost-a-${seed}@example.test`), signIn(contexts[1], baseURL, `ghost-b-${seed}@example.test`)]);
    await Promise.all([a.goto(room(peerB)), b.goto(room(peerA))]);
    await a.getByRole("button", { name: "Enter the Ghost Room" }).click();
    await expect(a.getByText(/Waiting for M/)).toBeVisible();
    await expect(a.getByRole("timer")).toHaveCount(0);
    await b.getByRole("button", { name: "Enter the Ghost Room" }).click();
    await expect(a.getByRole("heading", { name: "Ghost Room · Live" })).toBeVisible();
    await expect(b.getByRole("heading", { name: "Ghost Room · Live" })).toBeVisible();
    await scenario({ a, b, contexts, seed });
  } finally { await Promise.all(contexts.map((context) => context.close())); }
}

test("relays encrypted messages, masks contact details, reports a transcript and only reveals first names after mutual Keep", async ({ browser, baseURL }) => {
  await withRoom(browser, baseURL!, "keep", async ({ a, b, contexts }) => {
    const plaintext = "Try name@example.com";
    await a.getByRole("textbox", { name: "Message" }).fill(plaintext);
    await expect(a.getByText(/Contact details are hidden/)).toBeVisible();
    const sent = a.waitForRequest((request) => request.url().includes("/api/club/ghost/") && request.method() === "POST" &&
      request.postDataJSON()?.event === "message");
    await a.getByRole("button", { name: "Send", exact: true }).click();
    const wire = (await sent).postData()!;
    expect(wire).toContain('"ciphertext"');
    expect(wire).not.toContain("name@example.com");
    await expect(b.getByRole("log")).toContainText("Try •••");
    await expect(b.getByRole("log")).not.toContainText("name@example.com");
    await expect(a.getByText("Maya", { exact: true })).toHaveCount(0);

    await b.getByRole("button", { name: "Report or block" }).click();
    const dialog = b.getByRole("dialog");
    await expect(dialog.getByText(/messages still held/)).toBeVisible();
    const report = b.waitForRequest((request) => request.method() === "POST" && request.postData()?.includes("name@example.com") === true);
    await dialog.getByRole("button", { name: "Report", exact: true }).click();
    expect((await report).postData()).toContain(plaintext);
    await expect(b.getByRole("status")).toHaveText("Report sent.");

    await clock(contexts, baseURL!, time + 301_000);
    await expect(a.getByRole("heading", { name: "Keep M, or ghost?" })).toBeVisible();
    await expect(b.getByRole("heading", { name: "Keep H, or ghost?" })).toBeVisible();
    await a.getByRole("button", { name: "Keep", exact: true }).click();
    await expect(a.getByRole("status")).toHaveText("Choice saved. Waiting for the result.");
    await expect(b.getByRole("button", { name: "Keep", exact: true })).toBeEnabled();
    await b.getByRole("button", { name: "Keep", exact: true }).click();
    await expect(a.getByRole("heading", { name: "Meet Maya." })).toBeVisible();
    await expect(b.getByRole("heading", { name: "Meet Hana." })).toBeVisible();
    await a.getByRole("link", { name: "Keep chatting" }).click();
    await expect(a.getByRole("heading", { name: "Chat with Maya" })).toBeVisible();
    await a.getByRole("textbox", { name: "Message" }).fill("Hi, buddy!");
    await a.getByRole("button", { name: "Send", exact: true }).click();
    await expect(a.getByRole("log")).toContainText("Hi, buddy!");
    await a.getByRole("button", { name: "Delete message" }).click();
    await expect(a.getByRole("log")).not.toContainText("Hi, buddy!");
  });
});

test("one Ghost choice ends the room for both and greys out the pair in the Club", async ({ browser, baseURL }) => {
  await withRoom(browser, baseURL!, "ghost", async ({ a, b, contexts }) => {
    await clock(contexts, baseURL!, time + 301_000);
    await expect(a.getByRole("button", { name: "Keep", exact: true })).toBeVisible();
    await expect(b.getByRole("button", { name: "Ghost", exact: true })).toBeVisible();
    await a.getByRole("button", { name: "Keep", exact: true }).click();
    await b.getByRole("button", { name: "Ghost", exact: true }).click();
    for (const page of [a, b]) {
      await expect(page.getByRole("heading", { name: "Ghosted." })).toBeVisible();
      await expect(page.getByRole("link", { name: "Keep chatting" })).toHaveCount(0);
      await page.getByRole("link", { name: "Back to the club" }).click();
      const tile = page.getByRole("listitem").filter({ hasText: page === a ? "Canada" : "United Arab Emirates" });
      await expect(tile.getByText("Ghosted", { exact: true })).toBeVisible();
      await expect(tile.getByRole("button", { name: "Send request" })).toHaveCount(0);
    }
  });
});

test("blocking removes the room for the other participant", async ({ browser, baseURL }) => {
  await withRoom(browser, baseURL!, "block", async ({ a, b }) => {
    await a.getByRole("button", { name: "Report or block" }).click();
    await a.getByRole("dialog").getByRole("button", { name: "Block", exact: true }).click();
    await expect(a.getByRole("heading", { name: "The Yep Club" })).toBeVisible();
    await expect(b.getByRole("heading", { name: "This Ghost Room is closed." })).toBeVisible();
  });
});

test("the admin kill switch pauses a live room for both participants", async ({ browser, context, page, baseURL }) => {
  await withRoom(browser, baseURL!, "pause", async ({ a, b, seed }) => {
    await signIn(context, baseURL, "owner-admin@example.test");
    await context.addCookies([{ name: "khairyat-e2e-admin", value: seed, url: baseURL! }]);
    await page.goto("/admin/club/settings");
    await page.getByLabel("Ghost Room enabled").uncheck();
    await page.getByLabel("I confirm these changes to the Club settings.").check();
    await page.getByRole("button", { name: "Save Club settings" }).click();
    await expect(a.getByRole("heading", { name: "The Ghost Room is paused right now." })).toBeVisible();
    await expect(b.getByRole("heading", { name: "The Ghost Room is paused right now." })).toBeVisible();
  });
});

test("captures Ghost Room and buddy chat skeletons before slow content arrives", async ({ page, context, baseURL }, info) => {
  test.skip(process.env.SPEED_CAPTURE !== "1" || info.project.name !== "mobile-390", "Captures both viewport sizes once");
  test.setTimeout(80_000);
  await stabilizeDevNavigation(page);
  await context.addCookies([{ name: "khairyat-e2e-render-delay", value: "1700", url: baseURL! }]);
  for (const [route, screen, seed] of [[room(peerB), "ghost", "live"], [buddy, "buddy", "buddy"]]) {
    await signIn(context, baseURL, `audit-ghost-${seed}-loading@example.test`);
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

for (const theme of THEMES) {
  for (const state of ["live", "decide", "kept", "ghosted", "buddy"]) {
    test(`Ghost Room ${state} matches its ${theme} snapshot`, async ({ page, context, baseURL }, info) => {
      await stabilizeDevNavigation(page);
      await setTheme(context, baseURL, theme);
      await signIn(context, baseURL, `audit-ghost-${state}-${info.project.name}-${theme}@example.test`);
      await page.goto(state === "buddy" ? buddy : `${room(peerB)}?review=${state}`);
      await settle(page);
      await expectNoSeriousA11yViolations(page);
      await expect(page).toHaveScreenshot(`ghost-${state}-${theme}.png`, { fullPage: true, maxDiffPixelRatio: 0.001 });
    });
  }
}
