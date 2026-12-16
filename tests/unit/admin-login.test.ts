// @vitest-environment node
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { hashSync } from "bcryptjs";
import { afterEach, expect, it, vi } from "vitest";
import { adminConfig, deriveAdminKey, issueAdminSession, lifetime, validAdminSession } from "@/lib/auth/admin-session";

afterEach(() => vi.unstubAllEnvs());

it("requires the owner email and a bcrypt hash, even when a test cookie exists", () => {
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
  vi.stubEnv("SUPABASE_SERVICE_KEY", "");
  vi.stubEnv("ADMIN_EMAIL", "Owner@example.test");
  vi.stubEnv("ADMIN_PASSWORD_HASH", randomUUID());
  expect(adminConfig("khairyat.com")).toBeNull();
  vi.stubEnv("ADMIN_PASSWORD_HASH", hashSync(randomUUID(), 10));
  expect(adminConfig("khairyat.com")).toBeNull();
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", randomUUID());
  expect(adminConfig("khairyat.com")?.email).toBe("owner@example.test");
  vi.stubEnv("ADMIN_EMAIL", "");
  expect(adminConfig("khairyat.com")).toBeNull();
});

it("rejects modified, expired and rotated admin sessions", () => {
  const secret = randomUUID();
  const hash = randomUUID();
  const config = { email: "owner@example.test", hash, signingKey: deriveAdminKey(secret, hash) };
  const value = issueAdminSession(config, 1000);
  expect(lifetime).toBe(28800);
  expect(validAdminSession(config, value, 1001)).toBe(true);
  expect(validAdminSession(config, value, 1000 + lifetime * 1000)).toBe(false);
  expect(validAdminSession(config, value + "x", 1001)).toBe(false);
  expect(validAdminSession({ ...config, signingKey: deriveAdminKey(secret, randomUUID()) }, value, 1001)).toBe(false);
  expect(validAdminSession({ ...config, email: "other@example.test" }, value, 1001)).toBe(false);
  expect(validAdminSession({ ...config, signingKey: deriveAdminKey(randomUUID(), hash) }, value, 1001)).toBe(false);
  expect(validAdminSession(null, value, 1001)).toBe(false);
});

it("locks the source for 15 minutes after five attempts and clears on success", async () => {
  const db = new PGlite();
  try {
    await db.exec("create role anon; create role authenticated; create role service_role;");
    await db.exec(readFileSync(new URL("../../supabase/migrations/20261216000200_admin_login.sql", import.meta.url), "utf8"));
    const slot = async (clear = false) => (await db.query<{ allowed: boolean }>(
      "select public.admin_login_slot('fixture',$1) as allowed", [clear],
    )).rows[0].allowed;
    for (let i = 0; i < 5; i++) expect(await slot()).toBe(true);
    expect(await slot()).toBe(false);
    const row = await db.query<{ valid: boolean }>("select expires_at - now() between interval '14 minutes' and interval '15 minutes' as valid from admin_login_limits");
    expect(row.rows[0].valid).toBe(true);
    await db.exec("update admin_login_limits set expires_at = now()");
    expect(await slot()).toBe(true);
    expect(await slot(true)).toBe(true);
    expect((await db.query("select * from admin_login_limits")).rows).toHaveLength(0);
    await db.exec("set role authenticated");
    await expect(slot()).rejects.toThrow(/permission denied/);
  } finally { await db.close(); }
}, 30000);
