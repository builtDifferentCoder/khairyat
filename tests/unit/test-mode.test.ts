import { describe, expect, it } from "vitest";
import { testAuthEnabled, testNow, testUserFromCookie } from "@/lib/auth/test-mode";

/**
 * The end-to-end tests sign in without Supabase. These tests prove that bypass
 * cannot be switched on in production.
 */
describe("test-only auth bypass", () => {
  const on = { E2E_AUTH_BYPASS: "1" };

  it("is on only with the flag, off Vercel, on localhost", () => {
    expect(testAuthEnabled(on, "localhost:3100")).toBe(true);
    expect(testAuthEnabled(on, "127.0.0.1:3100")).toBe(true);
    expect(testAuthEnabled(on, "[::1]:3100")).toBe(true);
  });

  it("is off without the flag", () => {
    expect(testAuthEnabled({}, "localhost:3100")).toBe(false);
    expect(testAuthEnabled({ E2E_AUTH_BYPASS: "true" }, "localhost:3100")).toBe(false);
    expect(testAuthEnabled({ E2E_AUTH_BYPASS: "0" }, "localhost:3100")).toBe(false);
  });

  it("is off in Vercel production, even with the flag", () => {
    expect(testAuthEnabled({ ...on, VERCEL: "1", VERCEL_ENV: "production" }, "localhost:3100")).toBe(false);
    expect(testAuthEnabled({ ...on, VERCEL_ENV: "production" }, "localhost")).toBe(false);
  });

  it("is off on Vercel previews and any Vercel build", () => {
    expect(testAuthEnabled({ ...on, VERCEL: "1", VERCEL_ENV: "preview" }, "localhost")).toBe(false);
    expect(testAuthEnabled({ ...on, VERCEL: "1" }, "localhost")).toBe(false);
  });

  it("is off for any real host name, even with the flag", () => {
    for (const host of ["khairyat.com", "www.khairyat.com", "localhost.evil.com", "khairyat.vercel.app", "192.168.1.8:3100"]) {
      expect(testAuthEnabled(on, host)).toBe(false);
    }
    expect(testAuthEnabled(on, null)).toBe(false);
    expect(testAuthEnabled(on, undefined)).toBe(false);
  });

  it("the fixed clock follows the same rule", () => {
    const env = { ...on, E2E_FIXED_NOW: "2026-12-02T10:30:00Z" };
    expect(testNow(env, "localhost:3100")?.toISOString()).toBe("2026-12-02T10:30:00.000Z");
    expect(testNow({ ...env, VERCEL_ENV: "production" }, "localhost:3100")).toBeNull();
    expect(testNow(env, "khairyat.com")).toBeNull();
    expect(testNow({ ...on, E2E_FIXED_NOW: "not a date" }, "localhost")).toBeNull();
  });

  it("reads the fake user from the cookie", () => {
    expect(testUserFromCookie("Demo%40Example.test")).toEqual({ id: "test-demo@example.test", email: "demo@example.test" });
    expect(testUserFromCookie("not-an-email")).toBeNull();
    expect(testUserFromCookie(undefined)).toBeNull();
  });
});
