// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { usernameField, visibleEmail, strongPassword } from "@/lib/auth/account";
import { generateKey, hashKey, matchesKey } from "@/lib/auth/keys";
import { guard } from "@/lib/auth/account-limits";
import { personFields } from "@/lib/checkin/validation";

describe("username accounts", () => {
  it("normalizes case and enforces the username alphabet and length", () => {
    expect(usernameField.parse("SUNNY_123")).toBe("sunny_123");
    for (const value of ["ab", "x".repeat(21), "ab-c", "🙂abc", "first last", "@alex"]) {
      expect(usernameField.safeParse(value).success).toBe(false);
    }
  });
  it("rejects common passwords and oversized bcrypt input", () => {
    for (const value of ["too-short", "Password123!", "qwertyuiop", "1234567890", "🌻".repeat(20)]) {
      expect(strongPassword(value)).toBe(false);
    }
    expect(strongPassword("A fresh sunrise!")).toBe(true);
  });
  it("does not expose synthetic addresses or accept them for alerts", () => {
    const email = "abc@users.khairyat.invalid";
    expect(visibleEmail(email)).toBeNull();
    expect(personFields.safeParse({ email, name: "Alex", relationship: "" }).success).toBe(false);
  });
  it("generates distinct high entropy keys and verifies only matching bcrypt hashes", async () => {
    const key = generateKey();
    expect(key).toMatch(/^KHR(-[2-9A-HJKMNP-Z]{4}){6}$/);
    const digest = await hashKey(key);
    expect(digest).not.toContain(key);
    expect(await matchesKey(key.toLowerCase(), digest)).toBe(true);
    expect(await matchesKey(generateKey(), digest)).toBe(false);
    expect(await matchesKey(key + "abc", digest)).toBe(false);
  });
  it("challenges on the fourth attempt and limits lookups without sending raw identifiers", async () => {
    vi.stubEnv("TURNSTILE_SITE_KEY", "site");
    vi.stubEnv("TURNSTILE_SECRET_KEY", "test");
    try {
      const rpc = vi.fn().mockResolvedValue({ data: 4 });
      const db = { rpc } as unknown as SupabaseClient;
      const headers = new Headers({ "x-real-ip": "192.0.2.1" });
      expect(await guard(db, headers, "access", "hidden_alex")).toEqual({ problem: "challenge", siteKey: "site" });
      expect(JSON.stringify(rpc.mock.calls)).not.toMatch(/hidden_alex|192\.0\.2\.1/);
      rpc.mockResolvedValue({ data: 81 });
      expect(await guard(db, headers, "lookup", "alex")).toEqual({ problem: "limit" });
    } finally { vi.unstubAllEnvs(); }
  });
});
