import { afterEach, describe, expect, it, vi } from "vitest";
import { siteUrl } from "@/lib/site-url";

describe("siteUrl", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("prefers NEXT_PUBLIC_SITE_URL (the custom domain)", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://khairyat.com");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "khairyat.vercel.app");
    expect(siteUrl().origin).toBe("https://khairyat.com");
  });

  it("falls back to Vercel's production domain", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "khairyat.vercel.app");
    expect(siteUrl().origin).toBe("https://khairyat.vercel.app");
  });

  it("uses localhost when nothing is set", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");
    expect(siteUrl().origin).toBe("http://localhost:3000");
  });
});
