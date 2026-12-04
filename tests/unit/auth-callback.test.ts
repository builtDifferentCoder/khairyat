// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/auth/callback/route";
import { LOCALE_COOKIE } from "@/i18n/routing";

const { exchangeCodeForSession, verifyOtp } = vi.hoisted(() => ({
  exchangeCodeForSession: vi.fn(),
  verifyOtp: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({ auth: { exchangeCodeForSession, verifyOtp } }),
}));

const origin = "https://example.test";
const adminEmail = "pilot@example.test";
const verifiedAt = "2026-12-04T10:00:00Z";

function authenticated(email: string, emailConfirmedAt?: string) {
  return { data: { session: {}, user: { email, email_confirmed_at: emailConfirmedAt } }, error: null };
}

describe("post-sign-in redirect", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("ADMIN_EMAILS", adminEmail);
    vi.stubEnv("E2E_AUTH_BYPASS", "0");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("sends a verified admin to /admin after exchanging an auth code", async () => {
    exchangeCodeForSession.mockResolvedValue(authenticated(adminEmail.toUpperCase(), verifiedAt));
    const response = await GET(new NextRequest(`${origin}/auth/callback?code=valid`));
    expect(exchangeCodeForSession).toHaveBeenCalledWith("valid");
    expect(response.headers.get("location")).toBe(`${origin}/admin`);
  });

  it("sends a verified admin to the localized admin route after a magic link", async () => {
    verifyOtp.mockResolvedValue(authenticated(adminEmail, verifiedAt));
    const request = new NextRequest(`${origin}/auth/callback?token_hash=valid&type=magiclink`, {
      headers: { cookie: `${LOCALE_COOKIE}=ur` },
    });
    const response = await GET(request);
    expect(verifyOtp).toHaveBeenCalledWith({ token_hash: "valid", type: "magiclink" });
    expect(response.headers.get("location")).toBe(`${origin}/ur/admin`);
  });

  it.each([
    ["regular email", "regular@example.test", verifiedAt],
    ["unverified admin email", adminEmail, undefined],
  ])("sends a signed-in user with a %s to the family dashboard", async (_, email, confirmedAt) => {
    exchangeCodeForSession.mockResolvedValue(authenticated(email, confirmedAt));
    const response = await GET(new NextRequest(`${origin}/auth/callback?code=valid`));
    expect(response.headers.get("location")).toBe(`${origin}/dashboard`);
  });
});
