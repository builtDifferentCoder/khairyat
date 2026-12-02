import { describe, expect, it, vi } from "vitest";
import { buildNewAccount, ensureAccount, TRIAL_DAYS } from "@/lib/dashboard/account";
import { canAddContact, canAddParent, planLimits } from "@/lib/dashboard/limits";
import type { Account, DashboardStore } from "@/lib/dashboard/types";

describe("plan limits", () => {
  it("Basic covers 1 parent and 2 contacts per parent", () => {
    expect(planLimits("basic")).toEqual({ parents: 1, contacts: 2 });
  });
  it("Family covers 2 parents and 5 contacts per parent", () => {
    expect(planLimits("family")).toEqual({ parents: 2, contacts: 5 });
  });
  it("no plan yet counts as Basic", () => {
    expect(planLimits(null)).toEqual(planLimits("basic"));
  });
  it("allows adding up to the limit, not past it", () => {
    expect(canAddParent("basic", 0)).toBe(true);
    expect(canAddParent("basic", 1)).toBe(false);
    expect(canAddParent("family", 1)).toBe(true);
    expect(canAddParent("family", 2)).toBe(false);
    expect(canAddContact("basic", 1)).toBe(true);
    expect(canAddContact("basic", 2)).toBe(false);
    expect(canAddContact("family", 4)).toBe(true);
    expect(canAddContact("family", 5)).toBe(false);
  });
});

describe("account creation on first sign-in", () => {
  const user = { id: "u1", email: "Ayesha@Example.com" };
  const now = new Date("2026-12-02T10:00:00Z");

  it("a visitor in Pakistan gets the pk market in PKR", () => {
    const a = buildNewAccount(user, "PK", now);
    expect(a).toMatchObject({ market: "pk", currency: "PKR" });
  });

  it.each(["AE", "GB", "US", "", null, undefined])("anyone else (%j) gets intl in USD", (country) => {
    expect(buildNewAccount(user, country, now)).toMatchObject({ market: "intl", currency: "USD" });
  });

  it("starts a 7-day trial with no plan chosen yet", () => {
    const a = buildNewAccount(user, " pk ", now);
    expect(a.market).toBe("pk");
    expect(a.subscription_status).toBe("trialing");
    expect(a.plan).toBeNull();
    expect(a.trial_ends_at).toBe("2026-12-09T10:00:00.000Z");
    expect(TRIAL_DAYS).toBe(7);
  });

  it("stores the user id and the email in lowercase", () => {
    expect(buildNewAccount(user, "PK", now)).toMatchObject({ user_id: "u1", email: "ayesha@example.com" });
  });

  function storeWith(existing: Account | null) {
    const createAccount = vi.fn(async (row) => ({ id: "a1", ...row }));
    const store = { getAccount: vi.fn(async () => existing), createAccount } as unknown as DashboardStore;
    return { store, createAccount };
  }

  it("creates the account only when there isn't one", async () => {
    const { store, createAccount } = storeWith(null);
    const account = await ensureAccount(store, user, "PK", now);
    expect(createAccount).toHaveBeenCalledOnce();
    expect(account).toMatchObject({ id: "a1", market: "pk" });
  });

  it("returns the existing account without creating another", async () => {
    const existing = { id: "a0", ...buildNewAccount(user, "US", now) };
    const { store, createAccount } = storeWith(existing);
    expect(await ensureAccount(store, user, "PK", now)).toBe(existing);
    expect(createAccount).not.toHaveBeenCalled();
  });
});
