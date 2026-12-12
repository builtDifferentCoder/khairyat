import { describe, expect, it } from "vitest";
import { compare, tokensIn } from "../../scripts/check-i18n";
import { DEFAULT_LOCALE, LOCALE_CODES } from "@/i18n/locales";
import { routing } from "@/i18n/routing";

describe("i18n setup", () => {
  it("serves English without a locale prefix and disables language detection", () => {
    expect(DEFAULT_LOCALE).toBe("en");
    expect(LOCALE_CODES).toEqual(["en"]);
    expect(routing.localePrefix).toBe("as-needed");
    expect(routing.localeDetection).toBe(false);
  });

  it("detects missing, extra and broken-placeholder keys", () => {
    expect(compare("xx", { a: "Hi {name}", b: "x" }, { a: "Hello", c: "y" })).toEqual([
      { locale: "xx", key: "a", issue: "placeholders" },
      { locale: "xx", key: "b", issue: "missing" },
      { locale: "xx", key: "c", issue: "extra" },
    ]);
    expect(tokensIn("Email <email></email>")).toEqual(["</email>", "<email>"]);
  });
});
