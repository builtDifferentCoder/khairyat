// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST, PUT } from "@/app/api/push/subscriptions/route";
import { PushEndpointConflict } from "@/lib/checkin/store";

const { context, subscribe, lookup, send, configuration } = vi.hoisted(() => ({
  context: vi.fn(), subscribe: vi.fn(), lookup: vi.fn(), send: vi.fn(), configuration: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({ createSupabaseAdminClient: () => ({ from: () => ({ delete: () => ({eq: () => ({eq: async () => ({error:null})})}), upsert: async () => ({error:null}), insert: async () => ({error:null}), update: () => ({eq: async () => ({error:null})}) }) }) }));
vi.mock("@/lib/checkin/store", () => ({
  getAppContext: context,
  PushEndpointConflict: class PushEndpointConflict extends Error {},
}));
vi.mock("@/lib/notifications/vapid", () => ({ vapidConfiguration: configuration }));
vi.mock("@/lib/notifications/push", async (load) => ({
  ...await load<typeof import("@/lib/notifications/push")>(),
  pushChannel: () => ({ send }),
}));

const site = "https://khairyat.example.test";
const endpoint = "https://fcm.googleapis.com/fcm/send/test";
const subscription = { endpoint, keys: { p256dh: "A".repeat(87), auth: "A".repeat(22) } };

function request(method: string, body = subscription, origin = site) {
  return new Request(site + "/api/push/subscriptions", {
    method, headers: { origin, "content-type": "application/json", "user-agent": "Test browser" }, body: JSON.stringify(body),
  });
}

describe("push subscriptions API", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    context.mockResolvedValue({
      test: false, session: { user: { emailVerified: true } }, store: { subscribe, pushSubscription: lookup },
    });
    configuration.mockReturnValue({ publicKey: "public", privateKey: "private", subject: "mailto:hello@example.test" });
  });

  it("requires a verified same-origin session before saving", async () => {
    expect((await POST(request("POST", subscription, "https://elsewhere.test"))).status).toBe(403);
    context.mockResolvedValueOnce(null);
    expect((await POST(request("POST"))).status).toBe(401);
    expect(subscribe).not.toHaveBeenCalled();
    expect((await POST(request("POST"))).status).toBe(204);
    expect(subscribe).toHaveBeenCalledWith({ ...subscription, userAgent: "Test browser" });
  });

  it("distinguishes missing configuration from a device linked to another account", async () => {
    configuration.mockReturnValueOnce({ error: "missing" });
    expect((await POST(request("POST"))).status).toBe(503);
    subscribe.mockRejectedValueOnce(new PushEndpointConflict());
    expect((await POST(request("POST"))).status).toBe(409);
  });

  it("checks this account's device without sending a test push", async () => {
    lookup.mockResolvedValueOnce(null).mockResolvedValueOnce(subscription);
    const body = { ...subscription, checkOnly: true };
    expect(await (await PUT(request("PUT", body))).json()).toEqual({ registered: false });
    expect(await (await PUT(request("PUT", body))).json()).toEqual({ registered: true });
    expect(send).not.toHaveBeenCalled();
  });

  it("distinguishes a provider-expired owned subscription from a missing one", async () => {
    lookup.mockResolvedValueOnce(subscription);
    send.mockRejectedValueOnce({statusCode:410});
    expect((await PUT(request("PUT"))).status).toBe(410);
  });

  it("only sends a provider test for a subscription found in the signed-in account", async () => {
    lookup.mockResolvedValueOnce(null).mockResolvedValueOnce(subscription);
    expect((await PUT(request("PUT"))).status).toBe(404);
    expect(send).not.toHaveBeenCalled();
    expect((await PUT(request("PUT"))).status).toBe(204);
    expect(lookup).toHaveBeenCalledWith(endpoint);
    expect(send).toHaveBeenCalledWith({ subscription }, expect.objectContaining({ url: "/settings" }));
  });
});
