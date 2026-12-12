// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/auth/callback/route";

const { exchangeCodeForSession, verifyOtp } = vi.hoisted(() => ({
  exchangeCodeForSession: vi.fn(),
  verifyOtp: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({ auth: { exchangeCodeForSession, verifyOtp } }),
}));

const origin = "https://example.test";
const authenticated = { data: { session: {}, user: { email: "person@example.test" } }, error: null };

describe("sign-in callback", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("E2E_AUTH_BYPASS", "0");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("exchanges an OAuth code and redirects to the app", async () => {
    exchangeCodeForSession.mockResolvedValue(authenticated);
    const response = await GET(new NextRequest(`${origin}/auth/callback?code=valid`));
    expect(exchangeCodeForSession).toHaveBeenCalledWith("valid");
    expect(response.headers.get("location")).toBe(`${origin}/today`);
  });

  it("verifies a magic-link hash and ignores a disabled locale", async () => {
    verifyOtp.mockResolvedValue(authenticated);
    const request = new NextRequest(`${origin}/auth/callback?token_hash=valid&type=magiclink`, {
      headers: { cookie: "NEXT_LOCALE=ur" },
    });
    const response = await GET(request);
    expect(verifyOtp).toHaveBeenCalledWith({ token_hash: "valid", type: "magiclink" });
    expect(response.headers.get("location")).toBe(`${origin}/today`);
  });

  it("reports an expired or invalid link with a retry path", async () => {
    exchangeCodeForSession.mockResolvedValue({ error: { message: "Expired" } });
    const response = await GET(new NextRequest(`${origin}/auth/callback?code=expired`));
    expect(response.headers.get("location")).toBe(`${origin}/login?error=link`);
  });
});
