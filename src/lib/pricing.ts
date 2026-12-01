/** Prices and plan contents, word for word from docs/content.md (Pricing). */

export type Currency = "pkr" | "usd";
export type PlanId = "basic" | "family";

export type Plan = {
  id: PlanId;
  name: string;
  badge?: string;
  monthly: Record<Currency, string>;
  yearly: Record<Currency, string>;
  includes: ReadonlyArray<string>;
};

export const PLANS: ReadonlyArray<Plan> = [
  {
    id: "basic",
    name: "Basic",
    monthly: { pkr: "Rs 499 / month", usd: "$5.99 / month" },
    yearly: { pkr: "Rs 4,999 / year (2 months free)", usd: "$59 / year (2 months free)" },
    includes: ["1 parent", "Daily check-in", "2 alert contacts", "WhatsApp + email alerts"],
  },
  {
    id: "family",
    name: "Family",
    badge: "Best for siblings",
    monthly: { pkr: "Rs 899 / month", usd: "$9.99 / month" },
    yearly: { pkr: "Rs 8,999 / year (2 months free)", usd: "$99 / year (2 months free)" },
    includes: ["2 parents", "5 contacts shared by siblings", "Weekly summary", "Voice-note check-ins"],
  },
];

export const CURRENCY_OPTIONS = [
  { value: "pkr", label: "Pakistan (PKR)" },
  { value: "usd", label: "Outside Pakistan (USD)" },
] as const satisfies ReadonlyArray<{ value: Currency; label: string }>;

/** Header Vercel sets to the visitor's ISO country code. */
export const COUNTRY_HEADER = "x-vercel-ip-country";

/** PKR for visitors in Pakistan, USD for everyone else (and when the country is unknown). */
export function defaultCurrency(country: string | null | undefined): Currency {
  return country?.trim().toUpperCase() === "PK" ? "pkr" : "usd";
}
