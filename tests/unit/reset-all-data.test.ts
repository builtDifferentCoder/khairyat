// @vitest-environment node
import { readFileSync, readdirSync } from "node:fs";
import { expect, it } from "vitest";

// Inspect the manual script as text only. Never execute the reset.
const sql = readFileSync("scripts/reset-all-data.sql", "utf8").replace(/--.*/g, "").trim();

it("targets exactly the app tables through Club Admin except app_settings", () => {
  const tables = new Set<string>();
  for (const file of readdirSync("supabase/migrations").sort()) {
    if (!file.endsWith(".sql") || file > "20261214000400_club_admin.sql") continue;
    const migration = readFileSync(`supabase/migrations/${file}`, "utf8");
    for (const [, action, names] of migration.matchAll(/(create|drop) table (?:if not exists )?(public\.\w+(?:,\s*public\.\w+)*)/gi)) {
      for (const name of names.split(/,\s*/)) {
        if (action === "create") tables.add(name);
        else tables.delete(name);
      }
    }
  }
  expect(tables.delete("public.app_settings")).toBe(true);
  expect(sql).toContain("to_regclass('public.club_filter_counts')");
  const targets = sql.replace("to_regclass('public.club_filter_counts')", "");
  expect(targets.match(/public\.\w+/g)?.sort()).toEqual([...tables].sort());
});

it("clears app data before Auth and verifies removal before the only commit", () => {
  expect(sql).toMatch(/^begin;[\s\S]*truncate table[\s\S]*restrict[\s\S]*delete from auth\.users;/i);
  expect(sql).toMatch(/delete from auth\.users;[\s\S]*auth\.identities[\s\S]*auth\.sessions[\s\S]*raise exception[\s\S]*commit;$/i);
  expect(sql.match(/\bcommit;/gi)).toHaveLength(1);
  expect(sql).not.toMatch(/\b(cascade|drop|alter|vault|supabase_migrations)\b/i);
});
