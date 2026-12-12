// @vitest-environment node
import { describe, expect, it } from "vitest";
import { signPushCheckin, verifyPushCheckin } from "@/lib/notifications/push-token";
import { trustedPushEndpoint } from "@/lib/notifications/push";

const user = "df424b46-e0e3-4edd-b98e-e69843ec9d9b";
const checkin = "8d895188-3504-42c0-a65f-93cce04ccdbf";
const clock = Date.parse("2026-12-12T09:00:00Z");
const secret = "test-signature-key";

describe("notification check-ins", () => {
  it("binds the action to a specific user and check-in", () => {
    const token = signPushCheckin(user, checkin, secret, clock);
    expect(verifyPushCheckin(token, secret, clock + 60_000)).toMatchObject({ user, checkin, purpose: "check-in" });
  });

  it("rejects expired and changed tokens", () => {
    const token = signPushCheckin(user, checkin, secret, clock);
    expect(verifyPushCheckin(token, secret, clock + 3 * 60 * 60_000)).toBeNull();
    expect(verifyPushCheckin(token, "other-secret", clock)).toBeNull();
    expect(verifyPushCheckin(`${token}x`, secret, clock)).toBeNull();
  });

  it("allows only the supported HTTPS push providers", () => {
    expect(trustedPushEndpoint("https://fcm.googleapis.com/fcm/send/test")).toBe(true);
    expect(trustedPushEndpoint("https://web.push.apple.com/test")).toBe(true);
    expect(trustedPushEndpoint("https://example.test/test")).toBe(false);
    expect(trustedPushEndpoint("http://fcm.googleapis.com/test")).toBe(false);
  });
});
