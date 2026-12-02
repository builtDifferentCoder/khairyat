import { describe, expect, it, vi } from "vitest";
import { createSupabaseStore } from "@/lib/dashboard/supabase-store";
import { PlanLimitError } from "@/lib/dashboard/types";

// A tiny fake of the Supabase query builder: every chain method returns itself,
// and awaiting it resolves to `result`.
function fakeClient(result: { data?: unknown; error?: unknown } = { data: [], error: null }) {
  const calls: Array<[string, unknown[]]> = [];
  const builder: Record<string, unknown> = {};
  for (const m of ["select", "insert", "update", "delete", "eq", "in", "gte", "order", "limit", "maybeSingle", "single"]) {
    builder[m] = (...args: unknown[]) => {
      calls.push([m, args]);
      return builder;
    };
  }
  builder.then = (resolve: (v: unknown) => void) => resolve({ data: null, error: null, ...result });
  const from = vi.fn((table: string) => {
    calls.push(["from", [table]]);
    return builder;
  });
  const deleteUser = vi.fn(async () => ({ error: null }));
  return { client: { from, auth: { admin: { deleteUser } } } as never, calls, from, deleteUser };
}

const user = { id: "u1", email: "ayesha@example.com" };

describe("Supabase store", () => {
  it("turns the database plan-limit errors into PlanLimitError", async () => {
    const { client } = fakeClient({ error: { code: "P0001", message: "plan_limit_contacts" } });
    const store = createSupabaseStore(client, null, user);
    await expect(store.addContact("p1", { name: "Sara", whatsapp_number: "+447911123456", email: null }, 3)).rejects.toEqual(
      new PlanLimitError("contacts"),
    );
  });

  it("creates the account with the service-role client, never the user's", async () => {
    const userClient = fakeClient();
    const admin = fakeClient({ data: { id: "a1" } });
    const store = createSupabaseStore(userClient.client, admin.client, user);
    await store.createAccount({
      user_id: "u1",
      email: "ayesha@example.com",
      market: "pk",
      currency: "PKR",
      plan: null,
      subscription_status: "trialing",
      trial_ends_at: "2026-12-09T00:00:00Z",
    });
    expect(admin.from).toHaveBeenCalledWith("accounts");
    expect(userClient.from).not.toHaveBeenCalled();
  });

  it("refuses to create an account without the service-role key", async () => {
    const store = createSupabaseStore(fakeClient().client, null, user);
    await expect(store.setPlan("basic")).rejects.toThrow(/SUPABASE_SERVICE_ROLE_KEY/);
  });

  it("delete: checks the service key first, so data is never deleted while the login stays", async () => {
    const userClient = fakeClient();
    const store = createSupabaseStore(userClient.client, null, user);
    await expect(store.deleteAccount()).rejects.toThrow(/SUPABASE_SERVICE_ROLE_KEY/);
    expect(userClient.from).not.toHaveBeenCalled();
  });

  it("delete: removes the account rows, the waitlist entry and the login", async () => {
    const userClient = fakeClient();
    const admin = fakeClient();
    const store = createSupabaseStore(userClient.client, admin.client, user);
    await store.deleteAccount();
    expect(userClient.calls).toEqual(
      expect.arrayContaining([
        ["from", ["accounts"]],
        ["delete", []],
        ["eq", ["user_id", "u1"]],
      ]),
    );
    expect(admin.calls).toEqual(expect.arrayContaining([["from", ["waitlist"]], ["eq", ["email", "ayesha@example.com"]]]));
    expect(admin.deleteUser).toHaveBeenCalledWith("u1");
  });

  it("normalises Postgres times to HH:MM", async () => {
    const { client } = fakeClient({
      data: [{ id: "p1", checkin_time: "09:00:00", contacts: null }],
    });
    const [p] = await createSupabaseStore(client, null, user).listParents();
    expect(p.checkin_time).toBe("09:00");
    expect(p.contacts).toEqual([]);
  });
});
