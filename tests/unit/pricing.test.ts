import { describe, expect, it } from "vitest";
import { defaultCurrency, PLANS } from "@/lib/pricing";

describe("defaultCurrency", () => {
  it("defaults to PKR for visitors in Pakistan", () => {
    expect(defaultCurrency("PK")).toBe("pkr");
    expect(defaultCurrency("pk")).toBe("pkr");
  });

  it("defaults to USD everywhere else, and when the country is unknown", () => {
    for (const country of ["AE", "GB", "US", "SA", "", null, undefined]) {
      expect(defaultCurrency(country)).toBe("usd");
    }
  });
});

describe("PLANS", () => {
  it("has the prices from docs/content.md", () => {
    const [basic, family] = PLANS;
    expect(basic.monthly).toEqual({ pkr: "Rs 499 / month", usd: "$5.99 / month" });
    expect(family.monthly).toEqual({ pkr: "Rs 899 / month", usd: "$9.99 / month" });
    expect(basic.yearly.usd).toBe("$59 / year (2 months free)");
    expect(family.yearly.pkr).toBe("Rs 8,999 / year (2 months free)");
    expect(family.badge).toBe("Best for siblings");
  });
});
