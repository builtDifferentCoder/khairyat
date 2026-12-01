import { describe, expect, it } from "vitest";
import { defaultCurrency, FEATURES, PRICES } from "@/lib/pricing";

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

describe("pricing data (docs/content.md 04 Pricing)", () => {
  it("has the monthly and yearly prices in both currencies", () => {
    expect(PRICES.monthly.basic).toEqual({ pkr: "Rs 499", usd: "$5.99" });
    expect(PRICES.monthly.family).toEqual({ pkr: "Rs 899", usd: "$9.99" });
    expect(PRICES.yearly.basic).toEqual({ pkr: "Rs 4,999", usd: "$59" });
    expect(PRICES.yearly.family).toEqual({ pkr: "Rs 8,999", usd: "$99" });
  });

  it("has the feature rows in order", () => {
    expect(FEATURES.map((f) => [f.key, f.values.basic, f.values.family])).toEqual([
      ["parents", 1, 2],
      ["contacts", 2, 5],
      ["daily", "yes", "yes"],
      ["alerts", "yes", "yes"],
      ["weekly", "no", "yes"],
      ["voice", "no", "soon"],
    ]);
  });
});
