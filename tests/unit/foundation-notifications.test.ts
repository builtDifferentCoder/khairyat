// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/cron/tick/route";
import { resendChannel } from "@/lib/notifications/email";
import { healthResponse } from "@/lib/monitoring/health";

const { insert, from, rpc } = vi.hoisted(() => ({ insert: vi.fn(), from: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseAdminClient: () => ({ from, rpc }) }));

afterEach(() => { vi.resetAllMocks(); vi.unstubAllEnvs(); });

describe("scheduler and notifications", () => {
  it("requires the scheduler secret before writing a heartbeat", async () => {
    vi.stubEnv("CRON_SECRET", "test-secret");
    expect((await POST(new Request("https://example.test"))).status).toBe(401);
    expect(from).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
    from.mockReturnValue({ insert });
    insert.mockResolvedValue({ error: null });
    rpc.mockResolvedValue({ data: [], error: null });
    const request = new Request("https://example.test", { headers: { "x-cron-secret": "test-secret" } });
    expect((await POST(request)).status).toBe(200);
    expect(from).toHaveBeenCalledWith("heartbeats");
    expect(rpc).toHaveBeenCalledWith("khairyat_tick", { p_now: expect.any(String) });
  });

  it("reports stale scheduler heartbeats", async () => {
    const now = new Date("2026-12-12T09:00:00Z");
    expect((await healthResponse(async () => "2026-12-12T08:57:00Z", now)).status).toBe(200);
    expect((await healthResponse(async () => "2026-12-12T08:55:00Z", now)).status).toBe(503);
  });

  it("sends from Khairyat through Resend with a retry-safe key", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(Response.json({ id: "mock-email-id" }));
    const email = resendChannel("test-key", fetch);
    await expect(email.send("person@example.test", { idempotencyKey: "alert-1", title: "Khairyat", body: "Hello" }))
      .resolves.toEqual({ id: "mock-email-id" });
    const init = fetch.mock.calls[0]?.[1];
    expect(new Headers(init?.headers).get("Idempotency-Key")).toBe("alert-1");
    expect(JSON.parse(String(init?.body)).from).toBe("Khairyat <noreply@khairyat.com>");
    expect(JSON.parse(String(init?.body)).reply_to).toBe("hello@khairyat.com");
  });
});
