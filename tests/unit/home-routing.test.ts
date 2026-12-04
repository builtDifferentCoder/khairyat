// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import proxy from "@/proxy";

const { getUser } = vi.hoisted(() => ({ getUser: vi.fn() }));
vi.mock("@supabase/ssr", () => ({ createServerClient: () => ({ auth: { getUser } }) }));

const origin = "https://example.test";
const adminEmail = "pilot@example.test";
const verifiedAt = "2026-12-04T10:00:00Z";

describe("homepage routing", () => {
  beforeEach(() => {
    getUser.mockReset();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://supabase.example.test");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "mock-key");
    vi.stubEnv("ADMIN_EMAILS", adminEmail);
    vi.stubEnv("E2E_AUTH_BYPASS", "0");
  });
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    ["/", "customer@example.test", verifiedAt, "/dashboard"],
    ["/ur", adminEmail, verifiedAt, "/ur/admin"],
    ["/", adminEmail, undefined, "/dashboard"],
  ])("routes a session on %s for %s (verification: %s) to %s", async (path, email, confirmedAt, destination) => {
    getUser.mockResolvedValue({ data: { user: { email, email_confirmed_at: confirmedAt } }, error: null });
    const request = new NextRequest(`${origin}${path}`, { headers: { cookie: "sb-session=mock" } });
    const response = await proxy(request);

    expect(response.headers.get("location")).toBe(`${origin}${destination}`);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("serves the signed-out homepage without calling Supabase and rechecks it on return", async () => {
    const response = await proxy(new NextRequest(`${origin}/`));

    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(getUser).not.toHaveBeenCalled();
  });
});
