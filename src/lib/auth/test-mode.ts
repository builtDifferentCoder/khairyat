/**
 * Test-only sign-in for the end-to-end tests (Playwright), so they never call Supabase.
 *
 * It is impossible to turn on in production. ALL of these must be true:
 *  1. E2E_AUTH_BYPASS is exactly "1" (only playwright.config.ts sets it);
 *  2. the app is NOT running on Vercel (VERCEL and VERCEL_ENV are unset;
 *     Vercel sets them on every production and preview deployment);
 *  3. the request is for localhost / 127.0.0.1 / [::1].
 * tests/unit/test-mode.test.ts proves each of these.
 */

type Env = Record<string, string | undefined>;

/** Holds the fake user's email while test mode is on. Ignored everywhere else. */
export const TEST_USER_COOKIE = "khairyat-e2e-user";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

function hostname(host: string): string {
  const h = host.trim().toLowerCase();
  if (h.startsWith("[")) return h.slice(0, h.indexOf("]") + 1);
  return h.replace(/:\d+$/, "");
}

export function testAuthEnabled(env: Env, host: string | null | undefined): boolean {
  if (env.E2E_AUTH_BYPASS !== "1") return false;
  if (env.VERCEL || env.VERCEL_ENV) return false;
  if (!host) return false;
  return LOCAL_HOSTS.has(hostname(host));
}

/**
 * A fixed "now" so dashboard snapshots don't change from day to day.
 * Only honoured while test mode is on for this request.
 */
export function testNow(env: Env, host: string | null | undefined): Date | null {
  if (!testAuthEnabled(env, host) || !env.E2E_FIXED_NOW) return null;
  const d = new Date(env.E2E_FIXED_NOW);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** A test user's id is derived from the email in the cookie. */
export function testUserFromCookie(value: string | undefined): { id: string; email: string } | null {
  if (!value) return null;
  const email = decodeURIComponent(value).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) return null;
  return { id: `test-${email}`, email };
}

export async function waitForTestRender(value?: string) {
  const delay = Number(value ?? 0);
  if (Number.isInteger(delay) && delay > 0 && delay <= 3_000) {
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
}
