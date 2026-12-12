// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/auth/callback/route";
import { ADMIN_INTENT_COOKIE } from "@/lib/auth/admin";
import { CONNECT_COOKIE, signLink } from "@/lib/notifications/links";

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

  it("returns an admin magic-link sign-in to the admin entry and clears the intent", async () => {
    verifyOtp.mockResolvedValue(authenticated);
    const request = new NextRequest(`${origin}/auth/callback?token_hash=valid&type=magiclink`, {
      headers: { cookie: `${ADMIN_INTENT_COOKIE}=1` },
    });
    const response = await GET(request);
    expect(response.headers.get("location")).toBe(`${origin}/admin`);
    expect(response.cookies.get(ADMIN_INTENT_COOKIE)?.value).toBe("");
  });

  it("continues a confirmed contact's opt-in flow after sign-in", async () => {
    vi.stubEnv("ALERT_SIGNING_SECRET", "test-link-secret");
    exchangeCodeForSession.mockResolvedValue(authenticated);
    const invite = signLink({
      purpose: "connect", person: "475ba7d6-a309-4400-ae2d-451fcb726a62", expires: Date.now() + 60_000,
    }, "test-link-secret");
    const request = new NextRequest(`${origin}/auth/callback?code=valid`, { headers: { cookie: `${CONNECT_COOKIE}=${invite}` } });
    expect((await GET(request)).headers.get("location")).toBe(`${origin}/connect`);
  });
});
