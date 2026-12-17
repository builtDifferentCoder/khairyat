import { expect, test, type Page } from "@playwright/test";
import { expectNoSeriousA11yViolations, seedLinkReview, settle, signIn, stabilizeDevNavigation, submitStaleCheckIn, THEMES, useTheme } from "./helpers";

const viewportWidths = [320, 375, 390, 768, 1024, 1440];
const appLayoutRoutes = [
  "/inbox?review=link", "/inbox", "/inbox?review=empty", "/inbox?review=watching", "/inbox?review=direct-watching", "/inbox?review=accepted-watching", "/people?review=alerts-off",
  "/today?review=unlocked", "/today?review=solo", "/today?review=invited",
  "/today", "/today?review=done", "/today?review=paused", "/today?review=missed",
  "/today?review=watching", "/today?review=off-watching", "/people", "/people?review=watching", "/people/add",
  "/today?review=first", "/today?review=after-deadline", "/today?review=checkin-error",
  "/looking-out-for", "/looking-out-for?review=watching", "/looking-out-for?review=reached",
  "/settings", "/settings?review=enabled", "/settings?review=rotate", "/settings?review=add-password", "/settings?review=delete-account", "/settings?review=phone", "/settings?review=watching",
  "/settings?review=timezone", "/settings?review=ask", "/settings?review=alert", "/settings?review=reminder",
];
const appRoutes = [
  "/i/7Kp2vQ9a?review=signed", "/i/7Kp2vQ9a?review=accepted",
  "/streaks", "/streaks?review=empty", "/streaks?review=eternal", "/today?review=tier", "/today?review=account", "/setup/time", "/setup/time?review=timezone", "/setup/time?review=ask",
  "/setup/time?review=alert", "/setup/time?review=reminder",
  "/setup/notifications", "/setup/notifications?from=today", "/setup/person", ...appLayoutRoutes,
];
const alertRoutes = ["/invite/review?decline=1", "/invite/review", "/alert/review", "/alert/review-no-phone", "/unsubscribe/review", "/connect", "/connect?review=push"];
const clubRoutes = ["/club", "/club?review=join", "/club?review=locked", "/club?view=requests", "/club?view=buddies", "/club?review=empty", "/club?review=report"];
const leaderboardRoutes = ["/club/leaderboard", "/club/leaderboard?review=empty"];
const ghostPeer = "33000000-1234-4000-a000-000000000001";
const ghostRoute = `/club/ghost/${ghostPeer}`;
const buddyRoute = `/club/buddy?peer=${ghostPeer}`;
const ghostRoutes = ["ready", "live", "decide", "kept", "ghosted", "paused", "expired", "report"].map((state) => `${ghostRoute}?review=${state}`);
const clubShellReviewRoutes = ["/today?review=club", "/people?review=club", "/looking-out-for?review=club", "/settings?review=club"];
const adminUserRoute = "/admin/users/6c4617b9-4906-4cbb-b301-000000000001";
const adminClubReport = "/admin/club?view=reports&report=5c4617b9-4906-4cbb-b301-000000000001";
const adminClubRoutes = [
  "/admin/club", "/admin/club?view=members", `${adminUserRoute}?tab=club`, "/admin/club?view=reports", adminClubReport, "/admin/club?view=flagged",
  "/admin/club?view=leaderboard", "/admin/club?view=leaderboard&week=2026-12-07",
  `${adminUserRoute}?review=club`, "/admin/users?review=club",
];
const adminRoutes = ["/admin?review=overview", "/admin/users", adminUserRoute, "/admin/users?review=delete", "/admin/club/settings", "/admin?review=club"];
const adminReviewRoutes = [
  "/admin/users?review=popup", "/admin/users?review=confirm", "/admin/users?q=deleted-fixture&deleted=1", `${adminUserRoute}?review=delete`,
];
const defaultRoutes = ["/i/00000000-0000-4000-8000-000000000001", "/", "/privacy", "/terms", "/login", "/signup", "/signup?review=key", "/recover", "/setup/account", "/dev/ui", "/retired-route", "/welcome", ...appRoutes.filter((route) => route !== "/today?review=checkin-error"), ...alertRoutes, ...clubRoutes, ...leaderboardRoutes, ...ghostRoutes, buddyRoute, "/admin", "/admin?error=login", ...adminRoutes, ...adminClubRoutes];
const routes = process.env.UX_ROUTES?.split(",").map((route) => route.trim()).filter(Boolean) ?? defaultRoutes;
const buttons = 'button,[role="button"],.app-button,[data-ui-button],summary';
const controls = `a[href],${buttons},[role="switch"],[role="tab"],[role="radio"],label[for],select,input:not([type="hidden"]),[onclick],[data-interactive]`;
const hoverables = `a[href],:is(${buttons}):not(:disabled,[aria-disabled="true"]),[data-interactive]`;

async function auditPointerStyles(page: Page) {
  await page.mouse.move(0, 0);
  const selector = `a[href],${buttons},[data-interactive]`;
  const cdp = await page.context().newCDPSession(page);
  const observations: string[] = [];
  const states = [
    ["rest", []], ["hover", ["hover"]], ["focus", ["focus", "focus-visible"]],
    ["active", ["hover", "active"]], ["visited", ["visited"]],
  ] as const;
  let ids: number[] = [];
  const treatments = new Map<number, { rest: string; hover?: string }>();
  try {
    await cdp.send("DOM.enable");
    await cdp.send("CSS.enable");
    const { root } = await cdp.send("DOM.getDocument");
    const { nodeIds } = await cdp.send("DOM.querySelectorAll", { nodeId: root.nodeId, selector });
    ids = nodeIds;
    for (const [state, pseudoClasses] of states) {
      await Promise.all(ids.map((nodeId) => cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: [...pseudoClasses] })));
      const styles = await page.evaluate(({ selector, buttons, hoverables }) =>
        [...document.querySelectorAll<HTMLElement>(selector)].flatMap((element, index) => {
          if (!element.getClientRects().length) return [];
          const inlineTextLink = element.matches("p a.text-link") && !element.matches(buttons);
          const css = getComputedStyle(element);
          const box = element.getBoundingClientRect();
          const modal = document.querySelector("dialog:modal");
          const checkHover = element.matches(hoverables) && (!modal || modal.contains(element)) && box.width > 1 && box.height > 1;
          const name = element.getAttribute("aria-label") || element.textContent?.trim().slice(0, 60) || element.tagName;
          const treatment = [css.color, css.backgroundColor, css.borderColor, css.filter, css.textDecorationLine, css.transform, css.opacity].join("|");
          return [{ index, inlineTextLink, name, checkHover, treatment, decoration: css.textDecorationLine }];
        }), { selector, buttons, hoverables });
      for (const style of styles) {
        const expected = style.inlineTextLink && (state === "hover" || state === "focus" || state === "active") ? "underline" : "none";
        if (style.decoration !== expected) {
          observations.push(`${state}: ${style.name} uses ${style.decoration}, expected ${expected}`);
        }
        if (!style.checkHover) continue;
        if (state === "rest") treatments.set(style.index, { rest: style.treatment });
        const prior = treatments.get(style.index);
        if (state === "hover" && prior) {
          if (style.treatment === prior.rest) observations.push(`Missing hover treatment on ${style.name}`);
          prior.hover = style.treatment;
        }
        if (state === "active" && style.treatment === prior?.hover) {
          observations.push(`Missing active treatment on ${style.name}`);
        }
      }
    }
  } finally {
    await Promise.all(ids.map((nodeId) => cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: [] })));
    await cdp.detach();
  }
  expect(observations, "Unexpected decoration or missing pointer treatment").toEqual([]);
}

async function auditLayout(page: Page, width: number) {
  const findings = await page.evaluate(({ buttons, controls, width }) => {
    const failures: string[] = [];
    const modal = document.querySelector("dialog:modal");
    const scrollViewport = (node: HTMLElement) => {
      const app = node.closest("[data-app-scroll]");
      return (node.closest("[role=option]")?.closest("[role=listbox]") ??
        node.closest("[data-dialog-scroll]") ?? (app && getComputedStyle(app).overflowY === "auto" ? app : null))?.getBoundingClientRect();
    };
    const visibleBounds = (node: HTMLElement) => {
      const box = node.getBoundingClientRect();
      const viewport = scrollViewport(node);
      return viewport ? {
        left: Math.max(box.left, viewport.left), right: Math.min(box.right, viewport.right),
        top: Math.max(box.top, viewport.top), bottom: Math.min(box.bottom, viewport.bottom),
      } : box;
    };
    const show = (node: HTMLElement) => {
      const style = getComputedStyle(node);
      const box = node.getBoundingClientRect();
      if (modal && !modal.contains(node)) return false;
      const viewport = scrollViewport(node);
      return style.visibility === "visible" && box.width > 1 && box.height > 1 && !node.closest("[inert]") &&
        (!viewport || (box.bottom > viewport.top && box.top < viewport.bottom));
    };
    const describe = (node: HTMLElement) => (node.getAttribute("aria-label") || node.innerText || node.tagName).trim().slice(0, 70);
    if (document.documentElement.scrollWidth > innerWidth) failures.push("Document scrolls horizontally");
    const dashboard = document.querySelector("[data-app-content]");
    if (width >= 1280 && dashboard && dashboard.getBoundingClientRect().width < width * 0.7) {
      failures.push("App content uses less than 70% of the desktop viewport");
    }
    const root = document.querySelector("main") ?? document.body;
    if (root.scrollWidth - root.clientWidth > 1) failures.push("Main content scrolls horizontally");
    const actionScope = modal ?? root;
    const primary = [
      ...actionScope.querySelectorAll<HTMLElement>('button[type="submit"], a.pressable[href], button.pressable, [role="listbox"] [role="option"]'),
      ...document.querySelectorAll<HTMLElement>('[data-primary-action]'),
    ].some((node) => show(node) && !node.matches(':disabled, [aria-disabled="true"]'));
    const clearState = [...actionScope.querySelectorAll<HTMLElement>('[data-clear-state]')]
      .some((node) => show(node) && node.innerText.trim());
    if (!primary && !clearState) failures.push("No visible primary action or clear empty state");
    if (/\bsomething\s+went\s+wrong\b/i.test(document.body.innerText)) {
      failures.push("Visible generic error message. Name the failed action and how to recover.");
    }
    const textNodes = [...document.querySelectorAll<HTMLElement>("header *, main *, footer *"), root as HTMLElement];
    for (const node of new Set(textNodes)) {
      if (!show(node) || !Array.from(node.childNodes).some((child) => child.nodeType === Node.TEXT_NODE && child.textContent?.trim())) continue;
      const style = getComputedStyle(node);
      if (style.textOverflow === "ellipsis" || Number.parseInt(style.webkitLineClamp, 10) > 0 || !node.clientWidth) continue;
      if (node.scrollWidth - node.clientWidth > 1) failures.push(`Clipped: ${describe(node)}`);
    }
    const visible = [...document.querySelectorAll<HTMLElement>("body *")]
      .filter((node) => (node.matches(controls) || typeof node.onclick === "function") && show(node));
    for (const [index, node] of visible.entries()) {
      const label = describe(node);
      const box = node.getBoundingClientRect();
      const css = getComputedStyle(node);
      const disabled = node.matches(':disabled, [aria-disabled="true"], label:has(+ :disabled)');
      const textInput = node.matches('input:not([type="checkbox"],[type="radio"],[type="button"],[type="submit"],[type="reset"])');
      const expectedCursor = disabled ? "not-allowed" : textInput ? null : "pointer";
      if (expectedCursor && css.cursor !== expectedCursor) failures.push(`Expected ${expectedCursor} cursor: ${label}`);
      if (node.matches(buttons) && css.textDecorationLine !== "none") failures.push(`Underlined button at rest: ${label}`);
      if (width <= 768 && (box.width < 44 || box.height < 44)) failures.push(`Small target: ${label} (${box.width}×${box.height})`);
      if (box.left < -1 || box.right > innerWidth + 1) failures.push(`Off-screen horizontally: ${label}`);
      const bounds = visibleBounds(node);
      for (const other of visible.slice(index + 1)) {
        if (node.contains(other) || other.contains(node)) continue;
        const next = visibleBounds(other);
        if (Math.min(bounds.right, next.right) - Math.max(bounds.left, next.left) > 1 &&
            Math.min(bounds.bottom, next.bottom) - Math.max(bounds.top, next.top) > 1) {
          failures.push(`Overlapping controls: ${label} and ${describe(other)}`);
        }
      }
    }
    return failures;
  }, { buttons, controls, width });
  expect(findings).toEqual([]);
}

async function auditFocus(page: Page) {
  const unfocused = await page.evaluate(() => {
    const panel = document.querySelector("dialog:modal, [data-picker-panel]");
    const focused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const wasPickerFocused = focused?.matches("[data-picker-focus]");
    if (panel || wasPickerFocused) focused?.blur();
    const styles = new Map<Element, string>();
    const describe = (element: Element) => {
      const css = getComputedStyle(element);
      return [css.outlineStyle, css.outlineWidth, css.outlineColor, css.getPropertyValue("box-shadow")].join("|");
    };
    for (const item of document.querySelectorAll("body *")) styles.set(item, describe(item));
    Object.assign(window, { auditFocusStyles: styles, auditFocusDescribe: describe });
    if (panel) panel.querySelector<HTMLElement>("button")?.focus();
    else if (wasPickerFocused) focused?.focus();
    return document.querySelectorAll("a[href],button,input,select,textarea,summary,[tabindex]").length + 2;
  });
  const seen = new Set<number>();
  for (let step = 0; step < unfocused; step += 1) {
    await page.keyboard.press("Tab");
    const focus = await page.evaluate((buttons) => {
      const element = document.activeElement;
      if (!element || element === document.body) return null;
      const css = getComputedStyle(element);
      const audit = window as Window & {
        auditFocusStyles?: Map<Element, string>;
        auditFocusDescribe?: (item: Element) => string;
      };
      const id = [...document.querySelectorAll("body *")].indexOf(element);
      const ring = ((css.outlineStyle !== "none" && Number.parseFloat(css.outlineWidth) > 0) ||
        css.getPropertyValue("box-shadow") !== "none") &&
        Boolean(audit.auditFocusStyles && audit.auditFocusDescribe &&
          audit.auditFocusStyles.get(element) !== audit.auditFocusDescribe(element));
      return {
        id, ring, name: element.getAttribute("aria-label") || element.textContent?.trim().slice(0, 80) || element.tagName,
        buttonDecoration: element.matches(buttons) ? css.textDecorationLine : "none",
      };
    }, buttons);
    if (!focus) continue;
    if (seen.has(focus.id)) break;
    seen.add(focus.id);
    expect(focus.ring, `Missing keyboard focus ring on ${focus.name}`).toBe(true);
    expect(focus.buttonDecoration, `Underlined button on focus: ${focus.name}`).toBe("none");
  }
  expect(seen.size).toBeGreaterThan(0);
}

async function openSchedulePicker(page: Page, route: string) {
  const picker = /^\/(setup\/time|settings)\?review=(timezone|ask|alert|reminder)$/.exec(route);
  if (!picker) return;
  const labels: Record<string, RegExp> = {
    timezone: /^My timezone/, ask: /^Ask me at/, alert: /^Tell my people after/,
    reminder: picker[1] === "settings" ? /^Remind me at/ : /^Remind me after/,
  };
  await page.getByRole("button", { name: labels[picker[2]] }).first().click();
  if (picker[2] === "timezone") {
    await page.getByRole("combobox", { name: "Search city or country" }).fill("stan");
    await expect(page.getByRole("option", { name: /Karachi.*Pakistan/ })).toBeVisible();
  } else {
    await expect(page.getByRole("listbox")).toBeVisible();
  }
}

const isAdminPopupReview = (route: string) => /^\/admin\/users\?review=(popup|delete|confirm|club)$/.test(route);

async function openAdminReview(page: Page, route: string) {
  if (isAdminPopupReview(route)) {
    await page.getByRole("link", { name: /Alexandria Marguerite/ }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    if (route.endsWith("?review=club")) {
      await page.getByRole("dialog").getByRole("heading", { name: "Yep Club", exact: true }).scrollIntoViewIfNeeded();
    }
  }
  const confirm = route.endsWith("?review=confirm");
  if (confirm || route.endsWith("?review=delete")) {
    await page.locator("summary").filter({ hasText: "Delete user" }).click();
    const confirmation = page.getByLabel("Type the user's email to confirm");
    await confirmation.scrollIntoViewIfNeeded();
    const remove = page.getByRole("button", { name: "Permanently delete user" });
    if (confirm) {
      await confirmation.fill("alexandria.marguerite.fitzgerald.anderson@example.test");
      await confirmation.blur();
      await expect(remove).toBeEnabled();
    } else {
      await expect(remove).toBeDisabled();
    }
  }
}

for (const route of routes) for (const theme of THEMES) for (const width of appLayoutRoutes.includes(route) ? [...viewportWidths, 1280] : viewportWidths) {
  test(`${route} ${theme} ${width}`, async ({ page, context, baseURL }, info) => {
    // The dev server can refresh a page while the audit inspects it. CI serves a production build.
    await stabilizeDevNavigation(page);
    await page.setViewportSize({ width, height: width <= 768 ? 844 : 900 });
    await useTheme(context, baseURL, theme);
    if (appRoutes.includes(route) || clubShellReviewRoutes.includes(route)) {
      const seed = route === "/people/add" ? "/add" : route.replace("?review=", "-").replace(/[?&=]/g, "-");
      await signIn(context, baseURL, `audit${seed.replaceAll("/", "-")}-${theme}-${width}@example.test`);
      if (["/today?review=done", "/today?review=first", "/today?review=after-deadline"].includes(route)) {
        await context.grantPermissions(["notifications"]);
      }
      if (route === "/setup/notifications?from=today") {
        await page.addInitScript(() => Object.defineProperty(Notification, "permission", { value: "denied" }));
      }
    }
    if (alertRoutes.includes(route)) {
      const prefix = route === "/connect?review=push" ? "linked-" : "";
      await seedLinkReview(context, baseURL, `${prefix}${route.slice(1).replace(/[^a-z0-9-]/g, "-")}-${theme}-${width}`, route.startsWith("/connect"));
      if (route === "/connect?review=push") await signIn(context, baseURL, "sara@example.test");
    }
    if (adminRoutes.includes(route) || adminReviewRoutes.includes(route) || adminClubRoutes.includes(route)) {
      await signIn(context, baseURL, "owner-admin@example.test");
    }
    if (route === "/admin?review=club" || adminClubRoutes.includes(route)) {
      await context.addCookies([{ name: "khairyat-e2e-admin", value: `club-admin-review-${theme}-${width}`, url: baseURL! }]);
    }
    if (clubRoutes.includes(route)) await signIn(context, baseURL,
      `audit-club-${route.replace(/[^a-z0-9-]+/gi, "-")}-${theme}-${width}@example.test`);
    if (leaderboardRoutes.includes(route)) await signIn(context, baseURL,
      `club-board-${route.endsWith("empty") ? "empty" : "review"}-${theme}-${width}@example.test`);
    if (ghostRoutes.includes(route) || route === buddyRoute) {
      const state = route === buddyRoute ? "buddy" : new URL(route, baseURL).searchParams.get("review");
      await signIn(context, baseURL, `audit-ghost-${state}-${theme}-${width}@example.test`);
    }
    if (route === "/settings?review=enabled") {
      await context.grantPermissions(["notifications"]);
      await page.addInitScript(() => {
        Object.defineProperty(Notification, "permission", { value: "granted" });
        Object.defineProperty(navigator.serviceWorker,"getRegistration",{value:async () => ({
          pushManager:{getSubscription:async () => ({endpoint:"https://fcm.googleapis.com/fcm/send/mock-device"})},
        })});
      });
      await page.route("**/api/push/subscriptions", route => route.fulfill({json:{registered:true}}));
    }
    if (route === "/settings?review=add-password") {
      await context.addCookies([{ name: "khairyat-e2e-owner", value: "sunnyhamza:google", url: baseURL! }]);
    }
    if (route === "/setup/account") await signIn(context, baseURL, "google-new@example.test");
    const faults: string[] = [];
    page.on("pageerror", (error) => faults.push(error.message));
    page.on("console", (event) => {
      const expectedNotFound = route === "/retired-route" &&
        event.text().startsWith("Failed to load resource: the server responded with a status of 404") &&
        event.location().url === new URL(route, baseURL).href;
      if (event.type() === "error" && !expectedNotFound) faults.push(event.text());
    });
    page.on("requestfailed", (request) => faults.push(`${request.method()} ${request.url()} ${request.failure()?.errorText}`));
    page.on("response", (response) => {
      if (response.status() >= 400 && response.request().resourceType() !== "document") faults.push(`${response.status()} ${response.url()}`);
    });
    const navigation = await page.goto(route === "/inbox?review=link" ? "/i/7Kp2vQ9a" : route);
    expect(navigation?.status()).toBe(route === "/retired-route" ? 404 : 200);
    await settle(page);
    if (route === "/settings?review=enabled") {
      const enabled = page.getByText("Notifications are on for this device.");
      await expect(enabled).toBeVisible();
      await enabled.scrollIntoViewIfNeeded();
      await expect(page.getByRole("button", {name:"Turn on notifications"})).toHaveCount(0);
    }
    if (route === "/today?review=unlocked") {
      const prompt = page.getByRole("link", { name: /You've unlocked Yep Club/ });
      await expect(prompt).toBeVisible();
      await prompt.scrollIntoViewIfNeeded();
    }
    if (route === "/inbox?review=link") {
      await page.getByRole("button", { name: "Not right now" }).click();
      await expect(page).toHaveURL(/\/today$/);
      await settle(page);
      await page.locator('nav a[href="/inbox"]:visible').click();
      await expect(page).toHaveURL(/\/inbox$/);
      await settle(page);
      await expect(page).toHaveTitle(/Khairyat/);
      await expect(page.getByText(/Hamza wants you/)).toBeVisible();
    }
    if (route === "/inbox?review=accepted-watching" || route === "/i/7Kp2vQ9a?review=accepted") {
      await page.getByRole("button", { name: "Accept", exact: true }).first().click();
      await page.getByRole("button", { name: "Get alerts by email instead" }).click();
      await expect(page.getByLabel("Email for alerts")).toBeVisible();
      if (route.startsWith("/i/")) await expect(page).toHaveTitle("Khairyat invitation");
    }
    if (route === "/setup/notifications?from=today") {
      await expect(page.getByRole("heading", { name: "Notifications are blocked for khairyat.com." })).toBeVisible();
    }
    if (route === "/connect?review=push") {
      await expect(page.getByRole("button", { name: "Turn on notifications" })).toBeVisible();
      await expect(page).toHaveTitle("Get alerts as notifications");
    }
    if (route === "/settings?review=phone") {
      await page.getByText("Account and security", { exact: true }).click();
      await expect(page.getByLabel("Share a phone number")).toBeVisible();
    }
    if (route === "/today?review=checkin-error") await submitStaleCheckIn(page);
    await openAdminReview(page, route);
    await openSchedulePicker(page, route);
    if (route === "/club?review=report") await page.getByRole("button", { name: "Report B", exact: true }).click();
    expect(faults).toEqual([]);
    if (route === "/settings?review=rotate" || route === "/settings?review=add-password") {
      await page.getByText("Account and security", { exact: true }).click();
      await page.locator("summary").filter({ hasText: /Make a new recovery key|Add a password/ }).click();
      await page.locator('input[type="password"]').scrollIntoViewIfNeeded();
    }
    if (route === "/settings?review=delete-account") {
      await page.locator("summary").filter({ hasText: "Delete my account" }).click();
      await page.getByLabel("Type your username to confirm").scrollIntoViewIfNeeded();
    }
    if (route === "/signup?review=key") {
      await page.getByLabel("Your name").fill("Alexandria Marguerite Fitzgerald Anderson");
      await page.getByLabel("Username").fill("sunnyhamza");
      await expect(page.getByText(/Available\./)).toBeVisible();
      await page.getByLabel("Password", { exact: true }).fill("Example only!42");
      await page.getByRole("button", { name: "Create account" }).click();
      await expect(page.locator("[data-recovery-key]")).toBeVisible();
    }
    if (route === "/today?review=tier") {
      await page.getByRole("button", { name: /Yep/ }).click();
      await expect(page.getByRole("link", { name: /Still Breathing/ })).toBeVisible();
    }
    if (route === "/today?review=account") await page.getByRole("button", { name: "Account menu" }).click();
    await auditLayout(page, width);
    await auditPointerStyles(page);
    await expectNoSeriousA11yViolations(page);
    if (width === 390 || width === 1440) {
      const modal = await page.locator("dialog:modal").count() > 0;
      await page.screenshot({ path: info.outputPath("review.png"), fullPage: !modal, animations: "disabled" });
      if (route === "/settings" || route === "/admin/users?review=popup") {
        await page.getByText(route === "/settings" ? "Send me a test Still alive?" : "Recent push deliveries").scrollIntoViewIfNeeded();
        await page.screenshot({ path: info.outputPath("delivery.png"), animations: "disabled" });
      }
    }
    if (route === "/signup?review=key") {
      await auditFocus(page);
      return;
    }
    if (isAdminPopupReview(route)) await page.goto(route);
    else await page.reload();
    await settle(page);
    await openSchedulePicker(page, route);
    await openAdminReview(page, route);
    if (route === "/club?review=report") await page.getByRole("button", { name: "Report B", exact: true }).click();
    if (route === "/settings?review=phone") {
      await page.getByText("Account and security", { exact: true }).click();
      await expect(page.getByLabel("Share a phone number")).toBeVisible();
      await page.evaluate(() => { if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); });
    }
    if (route.endsWith("?review=delete")) {
      await page.locator("summary").filter({ hasText: "Delete user" }).click();
      await page.evaluate(() => { if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); });
    }
    await auditFocus(page);
  });
}
