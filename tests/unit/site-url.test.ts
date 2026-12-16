import { afterEach, describe, expect, it, vi } from "vitest";
import robots from "@/app/robots";
import { publicMetadata, structuredData } from "@/lib/public-metadata";
import sitemap from "@/app/sitemap";
import { CONTACT_EMAIL, SITE_NAME } from "@/lib/site";
import { localizedPath, pageAlternates, siteUrl } from "@/lib/site-url";

describe("site URL and brand", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("is https://khairyat.com by default", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    expect(siteUrl().href).toBe("https://khairyat.com/");
  });

  it("can be overridden with NEXT_PUBLIC_SITE_URL", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://staging.khairyat.com");
    expect(siteUrl().origin).toBe("https://staging.khairyat.com");
  });

  it("uses the Khairyat name and the hello@khairyat.com address", () => {
    expect(SITE_NAME).toBe("Khairyat");
    expect(CONTACT_EMAIL).toBe("hello@khairyat.com");
  });

  it("builds localized paths: English unprefixed, other languages prefixed", () => {
    expect(localizedPath("en", "/")).toBe("/");
    expect(localizedPath("en", "/privacy")).toBe("/privacy");
    expect(localizedPath("ur", "/")).toBe("/ur");
    expect(localizedPath("ur", "/terms")).toBe("/ur/terms");
  });

  it("gives each page a canonical URL in its own language plus hreflang alternates", () => {
    expect(pageAlternates("ur", "/privacy")).toEqual({
      canonical: "/ur/privacy",
      languages: { en: "/privacy", "x-default": "/privacy" },
    });
  });

  it("only advertises canonical public URLs and mirrors the five FAQs", () => {
    expect(sitemap().every(row => row.lastModified)).toBe(true);
    expect(robots().rules).toMatchObject({allow:"/",disallow:expect.arrayContaining(["/admin","/api","/inbox","/i/","/alert/","/dev"])});
    const graph = JSON.parse(structuredData)["@graph"];
    expect(graph.map((item:Record<string,string>) => item["@type"])).toEqual(["Organization","WebSite","SoftwareApplication","FAQPage"]);
    expect(graph[3].mainEntity).toHaveLength(5);
    const pages = (["home","privacy","terms"] as const).map(publicMetadata);
    expect(new Set(pages.map(page=>page.title)).size).toBe(3);
    for(const page of pages) {
      expect(page.title).toMatch(/^.{50,60}$/);
      expect(page.description).toMatch(/^.{140,160}$/);
    }
  });

  it("lists the public website and legal pages at the configured origin", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://staging.khairyat.com");
    expect(sitemap().map(({ url }) => url)).toEqual([
      "https://staging.khairyat.com/",
      "https://staging.khairyat.com/privacy",
      "https://staging.khairyat.com/terms",
    ]);
  });
});
