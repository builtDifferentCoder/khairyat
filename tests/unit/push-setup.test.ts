// @vitest-environment node
import { describe, expect, it } from "vitest";
import { pushAvailability, pushProblem, pushResponseProblem, vapidBytes, type PushStep } from "@/lib/notifications/push-client";
import { subscriptionPublicKey, vapidConfiguration } from "@/lib/notifications/vapid";

const publicKey = subscriptionPublicKey(true)!;
const env = {
  VAPID_PUBLIC_KEY: publicKey,
  VAPID_PRIVATE_KEY: Buffer.from([...Array(31).fill(0), 1]).toString("base64url"),
  VAPID_SUBJECT: "mailto:hello@example.test",
};

describe("notification configuration", () => {
  it("validates the exact key given to the browser against the server's private key", () => {
    expect(vapidConfiguration(env)).toEqual({ publicKey, privateKey: env.VAPID_PRIVATE_KEY, subject: env.VAPID_SUBJECT });
    const point = vapidBytes(publicKey);
    expect(point.length).toBe(65);
    expect(point[0]).toBe(4);
  });

  it("reports a missing or mismatched private key and rejects a mismatched build-time public key", () => {
    expect(vapidConfiguration({ ...env, VAPID_PRIVATE_KEY: "" })).toEqual({ error: "missing" });
    const wrongKey = Buffer.from([...Array(31).fill(0), 2]).toString("base64url");
    expect(vapidConfiguration({ ...env, VAPID_PRIVATE_KEY: wrongKey })).toEqual({ error: "invalid" });
    expect(vapidConfiguration({ ...env, NEXT_PUBLIC_VAPID_PUBLIC_KEY: "invalid" })).toEqual({ error: "invalid" });
  });
});

describe("push recovery", () => {
  it("gives iPhone Home Screen instructions before checking browser support", () => {
    expect(pushAvailability({ ios: true, standalone: false, supported: false, denied: false })).toBe("ios");
    expect(pushAvailability({ ios: true, standalone: true, supported: true, denied: false })).toBe("available");
    expect(pushAvailability({ ios: false, standalone: false, supported: false, denied: false })).toBe("unsupported");
    expect(pushAvailability({ ios: false, standalone: false, supported: true, denied: true })).toBe("denied");
  });

  it.each([
    ["permission", "NotAllowedError", "denied"],
    ["subscribe", "NotSupportedError", "unsupported"],
    ["subscribe", "InvalidAccessError", "configuration"],
    ["subscribe", "InvalidCharacterError", "configuration"],
    ["worker", "SecurityError", "worker"],
    ["worker", "TimeoutError", "network"],
    ["save", "TypeError", "network"],
  ] as const)("%s maps %s to %s", (step: PushStep, name, expected) => {
    expect(pushProblem(step, new DOMException("technical detail", name))).toBe(expected);
  });

  it.each([
    [400, "subscription"], [401, "session"], [403, "origin"], [404, "device"],
    [409, "linked"], [503, "configuration"], [500, "network"], [502, "network"],
  ])("maps HTTP %i to %s", (status, expected) => {
    expect(pushResponseProblem(status)).toBe(expected);
  });
});
