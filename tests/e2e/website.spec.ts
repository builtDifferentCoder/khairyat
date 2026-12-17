import { expect, test } from "@playwright/test";
import { expectNoSeriousA11yViolations, settle, stabilizeDevNavigation, THEMES, useTheme } from "./helpers";

test.beforeEach(async ({ page }) => {
  await stabilizeDevNavigation(page);
});

test("serves the new browser, install and link preview assets", async ({ page, request }, info) => {
  await page.goto("/");
  await expect(page.getByRole("banner").getByRole("link", { name: /^khairyat$/i })).toBeVisible();
  const favicon = page.locator('link[rel="icon"][sizes="32x32"]');
  await expect(favicon).toHaveAttribute("href", "/brand/khairyat-icon-32.png");
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute("href", "/brand/khairyat-icon-180.png");
  const preview = page.locator('meta[property="og:image"]');
  await expect(preview).toHaveAttribute("content", /\/brand\/link-preview-og-1200x630\.png/);
  await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute("content", /\/brand\/link-preview-og-1200x630\.png/);
  const alt = "Khairyat: Still alive? Prove it. Once a day.";
  await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute("content", alt);
  await expect(page.locator('meta[name="twitter:image:alt"]')).toHaveAttribute("content", alt);

  const install = await request.get("/manifest.webmanifest");
  expect(install.ok()).toBe(true);
  expect((await install.json()).icons).toEqual([
    { src: "/brand/khairyat-icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "/brand/khairyat-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    { src: "/brand/khairyat-icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ]);
  const previewUrl = new URL((await preview.getAttribute("content"))!);
  const files = ["/icon.svg", "/brand/khairyat-icon-32.png", "/brand/khairyat-icon-180.png", "/brand/khairyat-badge-96.png",
    "/brand/khairyat-icon-maskable-512.png", previewUrl.pathname];
  for (const file of files) expect((await request.get(file)).ok(), file).toBe(true);

  if (process.env.BRAND_REVIEW === "1") {
    const origin = new URL(page.url()).origin;
    await page.route(`${origin}/brand-review`, (route) => route.fulfill({ contentType: "text/html", body: `
      <!doctype html><html lang="en"><meta name="viewport" content="width=device-width, initial-scale=1">
      <title>Khairyat brand preview</title><style>
      * { box-sizing: border-box } body { margin: 0; font: 16px system-ui; padding: 24px; background: #f1edf4; color: #2b1640 }
      html[data-theme=dark] body { background: #18111f; color: white }
      main { margin: auto; max-width: 720px } p { margin-bottom: 10px }
      .tab { display: inline-flex; gap: 8px; align-items: center; padding: 10px 16px; background: white; border-radius: 12px 12px 0 0 }
      html[data-theme=dark] .tab { background: #33204a } .preview { display: block; max-width: 100%; height: auto; border-radius: 12px }
      </style><main><p>Browser tab preview</p><div class="tab"><img src="/brand/khairyat-icon-32.png" width="16" height="16" alt="">Khairyat</div>
      <p>Link preview</p><img class="preview" src="${previewUrl.pathname}" width="1200" height="630" alt="${alt}"></main></html>` }));
    await page.goto(`${origin}/brand-review`);
    await page.getByRole("img", { name: alt }).evaluate((img: HTMLImageElement) => img.decode());
    for (const width of [390, 1440]) for (const theme of THEMES) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate((value) => { document.documentElement.dataset.theme = value; }, theme);
      await page.screenshot({ path: info.outputPath(`brand-preview-${width}-${theme}.png`) });
    }
  }
});

test("takes visitors from the home page to sign-up", async ({ page }) => {
  const title = "Still alive? Prove it. Once a day.";
  const description = "One tap tells your people you're good. Skip it, and they come looking. Add one person and you unlock the Yep Club, full of strangers who are just a letter.";
  await page.goto("/");
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  await expect(page.getByText(description, { exact: true })).toBeVisible();
  await settle(page);
  await page.getByRole("link", { name: "Get started, it's free", exact: true }).click();
  await expect(page).toHaveURL(/\/welcome$/);
  const welcome = page.getByRole("main", { name: title, exact: true });
  await expect(welcome.getByRole("heading", { name: title, exact: true })).toBeVisible();
  await expect(welcome.getByText(description, { exact: true })).toBeVisible();
  await expect(welcome.getByRole("link", { name: "Get started, it's free", exact: true })).toHaveAttribute("href", "/signup");
});

test("fresh script nonces protect the document without blocking hydration", async ({page})=>{
  const seen = new Set<string>();
  const violations:string[]=[];
  page.on("console",message=>{if(message.type()==="error" && /Content Security Policy/i.test(message.text())) violations.push(message.text());});
  for(let i=0;i<2;i++){
    const res=await page.goto("/");
    const policy=res?.headers()["content-security-policy"] ?? "";
    const nonce=policy.match(/'nonce-([^']+)'/)?.[1];
    expect(nonce).toBeTruthy();
    seen.add(nonce!);
    await settle(page);
    expect(await page.locator('script[type="application/ld+json"]').evaluate(el=>(el as HTMLScriptElement).nonce)).toBe(nonce);
    expect(res?.headers()["cross-origin-opener-policy"]).toBe("same-origin");
  }
  expect(seen.size).toBe(2);
  expect(violations).toEqual([]);
});

test("only the public pages are indexable and English paths are canonical", async ({page,request})=>{
  for(const path of ["/","/terms","/privacy"]) {
    const res = await page.goto(path);
    expect(res?.headers()["x-robots-tag"]).toBeUndefined();
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h2").first()).toBeVisible();
    await expect(page).toHaveTitle(/^.{50,60}$/);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content",/^.{140,160}$/);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content","index, follow");
    for(const field of ['property="og:image"','name="twitter:image"']) {
      await expect(page.locator("meta["+field+"]")).toHaveAttribute("content",/brand\/link-preview-og-1200x630.png$/);
    }
  }
  const locale = await request.get("/en/privacy",{maxRedirects:0});
  expect(locale.status()).toBe(301);
  expect(locale.headers().location).toMatch(/\/privacy$/);
  const auth = await page.goto("/login");
  expect(auth?.headers()["x-robots-tag"]).toBe("noindex, nofollow");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content","noindex, nofollow");
  expect((await request.get("/missing-launch-page")).status()).toBe(404);
});

test("explains the check-in and links to the public legal pages", async ({ page }) => {
  await page.goto("/");
  await settle(page);
  await page.getByRole("link", { name: "See how it works" }).click();
  await expect(page).toHaveURL(/#how-it-works$/);
  await expect(page.getByRole("heading", { name: "Pick your time" })).toBeVisible();
  await expect(page.getByText("Anyone who wants someone to notice if they go quiet.", { exact: true })).toBeVisible();
  await expect(page.getByText("Night-shift workers", { exact: true })).toBeVisible();
  const question = page.getByText("What if I'm on holiday?", { exact: true });
  await question.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Pause your check-ins in Settings until you're ready to start again.")).toBeVisible();
  const privacyLink = page.getByRole("link", { name: "Privacy", exact: true });
  await expect(privacyLink).toHaveCSS("text-decoration-line", "none");
  await privacyLink.hover();
  await expect(privacyLink).toHaveCSS("text-decoration-line", "none");
  await privacyLink.click();
  await expect(page.getByRole("heading", { name: "Privacy", exact: true })).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/privacy$/);
  await expect(page.getByText(/Supabase handles sign-in/)).toBeVisible();
  const email = page.locator('main p a[href^="mailto:"]');
  await page.mouse.move(0, 0);
  await expect(email).toHaveCSS("text-decoration-line", "none");
  await email.hover();
  await expect(email).toHaveCSS("text-decoration-line", "underline");
  await expectNoSeriousA11yViolations(page);
  await page.getByRole("link", { name: "Terms", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Terms", exact: true })).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/terms$/);
  await expect(page.getByRole("heading", { name: "Emergencies", exact: true })).toBeVisible();
  await expectNoSeriousA11yViolations(page);
});

for (const theme of THEMES) {
  test(`home is accessible and matches its ${theme} snapshot`, async ({ page, context, baseURL }) => {
    await useTheme(context, baseURL, theme);
    await page.goto("/");
    await settle(page);
    await expectNoSeriousA11yViolations(page);
    await expect(page).toHaveScreenshot(`home-${theme}.png`, { fullPage: true, maxDiffPixelRatio: 0.01 });
  });
}
