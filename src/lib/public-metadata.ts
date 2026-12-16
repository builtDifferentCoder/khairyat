import type { Metadata } from "next";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { SITE_NAME, SITE_URL } from "./site";
import { pageAlternates } from "./site-url";
import messages from "../../messages/en.json";

export function publicMetadata(key: "home" | "privacy" | "terms"): Metadata {
  const path = key === "home" ? "/" : "/" + key;
  const { title, description } = messages.meta[key];
  const images = [{url: "/brand/link-preview-og-1200x630.png", width:1200, height:630, alt:messages.meta.ogAlt}];
  return {
    title, description, alternates: pageAlternates(DEFAULT_LOCALE, path),
    robots: {index:true, follow:true},
    openGraph: { type:"website", siteName:SITE_NAME, url:path, title, description, locale:DEFAULT_LOCALE, images },
    twitter: {card:"summary_large_image", title, description, images},
  };
}

export const questions = ["free", "emergency", "away", "alerts", "delete"] as const;

export const structuredData = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    {"@type":"Organization", name:SITE_NAME, url:SITE_URL, logo:SITE_URL + "/brand/khairyat-icon-512.png"},
    {"@type":"WebSite", name:SITE_NAME, url:SITE_URL},
    {"@type":"SoftwareApplication", name:SITE_NAME, url:SITE_URL, applicationCategory:"LifestyleApplication",
      operatingSystem:"Web", offers:{"@type":"Offer",price:0,priceCurrency:"USD"}},
    {"@type":"FAQPage", mainEntity:questions.map(key => {
      const {question,answer} = messages.website.faq[key];
      return {"@type":"Question",name:question,acceptedAnswer:{"@type":"Answer", text:answer}};
    })},
  ],
}).replaceAll("<","\\u003c");
