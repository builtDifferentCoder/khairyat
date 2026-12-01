/** Prices and plan features from docs/content.md (04 Pricing). Prices stay in Latin digits in every language. */

export type Currency = "pkr" | "usd";
export type PlanId = "basic" | "family";

export const PLAN_IDS: ReadonlyArray<PlanId> = ["basic", "family"];

export const PRICES: Record<"monthly" | "yearly", Record<PlanId, Record<Currency, string>>> = {
  monthly: {
    basic: { pkr: "Rs 499", usd: "$5.99" },
    family: { pkr: "Rs 899", usd: "$9.99" },
  },
  yearly: {
    basic: { pkr: "Rs 4,999", usd: "$59" },
    family: { pkr: "Rs 8,999", usd: "$99" },
  },
};

/** A feature cell: a count, included, not included, or included but coming soon. */
export type FeatureValue = number | "yes" | "no" | "soon";

export const FEATURES: ReadonlyArray<{ key: string; values: Record<PlanId, FeatureValue> }> = [
  { key: "parents", values: { basic: 1, family: 2 } },
  { key: "contacts", values: { basic: 2, family: 5 } },
  { key: "daily", values: { basic: "yes", family: "yes" } },
  { key: "alerts", values: { basic: "yes", family: "yes" } },
  { key: "weekly", values: { basic: "no", family: "yes" } },
  { key: "voice", values: { basic: "no", family: "soon" } },
];

export const CURRENCY_OPTIONS = [
  { value: "pkr", label: "PKR" },
  { value: "usd", label: "USD" },
] as const satisfies ReadonlyArray<{ value: Currency; label: string }>;

/** Header Vercel sets to the visitor's ISO country code. */
export const COUNTRY_HEADER = "x-vercel-ip-country";

/** PKR for visitors in Pakistan, USD for everyone else (and when the country is unknown). */
export function defaultCurrency(country: string | null | undefined): Currency {
  return country?.trim().toUpperCase() === "PK" ? "pkr" : "usd";
}
