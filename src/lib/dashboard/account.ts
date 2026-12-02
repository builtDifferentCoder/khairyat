import type { Account, DashboardStore, NewAccount } from "./types";

export const TRIAL_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The account row created on first sign-in. Market comes from Vercel's
 * x-vercel-ip-country header: PK → Pakistan/PKR, anything else (or unknown) → international/USD.
 */
export function buildNewAccount(
  user: { id: string; email: string },
  country: string | null | undefined,
  now: Date,
): NewAccount {
  const pk = country?.trim().toUpperCase() === "PK";
  return {
    user_id: user.id,
    email: user.email.toLowerCase(),
    market: pk ? "pk" : "intl",
    currency: pk ? "PKR" : "USD",
    plan: null,
    subscription_status: "trialing",
    trial_ends_at: new Date(now.getTime() + TRIAL_DAYS * DAY_MS).toISOString(),
  };
}

/** Returns the user's account, creating it on first sign-in. */
export async function ensureAccount(
  store: DashboardStore,
  user: { id: string; email: string },
  country: string | null | undefined,
  now: Date,
): Promise<Account> {
  const existing = await store.getAccount();
  if (existing) return existing;
  return store.createAccount(buildNewAccount(user, country, now));
}
