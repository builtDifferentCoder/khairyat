// @vitest-environment node
import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Person } from "@/lib/checkin/types";
import { deliveryStatus, verifiedDelivery } from "@/lib/notifications/status";
import { POST } from "@/app/api/resend/route";

const { update, match } = vi.hoisted(() => {
  const end = { select: () => ({ maybeSingle: async () => ({ data: { id: "contact" }, error: null }) }) };
  const match = vi.fn(() => ({ neq: () => end }));
  return { match, update: vi.fn(() => ({ eq: match })) };
});
vi.mock("@/lib/supabase/server", () => ({ createSupabaseAdminClient: () => ({ from: () => ({ update }) }) }));

const secret = "whsec_" + Buffer.from("only-a-test").toString("base64");
const id = "91400000-0000-4000-8000-000000000001";
function signed(body: string) {
  const time = Math.floor(Date.now() / 1000).toString();
  const signature = createHmac("sha256", "only-a-test").update("msg." + time + "." + body).digest("base64");
  return new Headers({ "svix-id": "msg", "svix-timestamp": time, "svix-signature": "v1," + signature });
}

describe("invite send status", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });
  it.each(["delivered", "bounced"] as const)("stores %s only for the original send", async status => {
    vi.stubEnv("RESEND_WEBHOOK_SECRET", secret);
    const body = JSON.stringify({ type: "email." + status, data: { email_id: id } });
    const request = new Request("https://example.test/api/resend", { method: "POST", body, headers: signed(body) });
    expect((await POST(request)).status).toBe(204);
    expect(update).toHaveBeenCalledWith({ delivery_status: status });
    expect(match).toHaveBeenCalledWith("mail_id", id);
  });
  it("requires a matching, recent signature", () => {
    const headers = signed("original");
    expect(verifiedDelivery(headers, "different", secret, Date.now())).toBe(false);
    expect(verifiedDelivery(headers, "original", secret, Date.now() + 301000)).toBe(false);
  });
  it("warns about missing mail configuration", () => {
    vi.stubEnv("RESEND_API_KEY", "");
    expect(deliveryStatus({ status: "invited" } as Person, false)).toBe("failed");
  });
});
