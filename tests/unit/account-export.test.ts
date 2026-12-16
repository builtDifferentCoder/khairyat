import { expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { accountData, sections } from "@/lib/checkin/export";

function store(fail = false) {
  const calls: string[] = [];
  const db = { from(table: string) {
    return {
      select(fields: string) {
        expect(fields).not.toMatch(/\*|hash|auth|endpoint|p256dh|token|url|transcript|device_key/);
        return this;
      },
      eq(key: string, id: string) {
        calls.push(table + "." + key);
        expect(id).toBe("owner");
        return this;
      },
      data: [], error: null, is() { return this; }, order() { return this; },
      range(offset: number) {
        if (fail) return { error: true };
        return { data: table === "checkins" && offset < 1000 ? Array(500).fill({}) : [{}] };
      },
    };
  }};
  return { db: db as unknown as SupabaseClient, calls };
}

it("scopes every section to its owner and includes later pages", async () => {
  const { db, calls } = store();
  const data = await accountData(db,"owner");
  expect(data.checkins).toHaveLength(1001);
  expect(new Set(calls)).toEqual(new Set([...sections.map(([table,key]) => table+"."+key),"people.contact_user_id"]));
});

it("does not return an incomplete archive on query failure", async () => {
  await expect(accountData(store(true).db,"owner")).rejects.toThrow("Export unavailable");
});
