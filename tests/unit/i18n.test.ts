import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import ur from "../../messages/ur.json";
import { compare, tokensIn } from "../../scripts/check-i18n";
import { DEFAULT_LOCALE, ENABLED_LOCALES, localeConfig } from "@/i18n/locales";
import { routing } from "@/i18n/routing";

describe("i18n setup", () => {
  it("English is the default and lives at / (prefix only for other languages)", () => {
    expect(DEFAULT_LOCALE).toBe("en");
    expect(routing.defaultLocale).toBe("en");
    expect(routing.localePrefix).toBe("as-needed");
  });

  it("never auto-detects the language from the browser", () => {
    expect(routing.localeDetection).toBe(false);
  });

  it("registers Urdu as RTL with the Nastaliq font, flagged for review", () => {
    const urConfig = localeConfig("ur");
    expect(urConfig).toMatchObject({ dir: "rtl", font: "ur", needsReview: true });
    expect(ENABLED_LOCALES.map((l) => l.code)).toEqual(["en", "ur"]);
  });

  it("every enabled locale has exactly the English keys and placeholders", () => {
    expect(compare("ur", en, ur)).toEqual([]);
  });

  it("detects missing, extra and broken-placeholder keys", () => {
    const problems = compare("xx", { a: "Hi {name}", b: "x" }, { a: "Salaam", c: "y" });
    expect(problems).toEqual([
      { locale: "xx", key: "a", issue: "placeholders" },
      { locale: "xx", key: "b", issue: "missing" },
      { locale: "xx", key: "c", issue: "extra" },
    ]);
    expect(tokensIn("Email <email></email> or {plan}")).toEqual(["</email>", "<email>", "{plan}"]);
  });

  it("times and prices stay in Latin digits in Urdu", () => {
    expect(ur.closing.title).toContain("09:00");
    expect(ur.week.summary).toContain("7/7");
  });
});
