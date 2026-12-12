// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DAY_MS, hashLink, INVITE_DAYS, readLink, signLink } from "@/lib/notifications/links";

const person = "475ba7d6-a309-4400-ae2d-451fcb726a62";
const secret = "test-secret-for-notification-links";

describe("signed notification links", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date("2026-12-12T09:04:00Z")); });
  afterEach(() => vi.useRealTimers());

  it("accepts a signed invitation for fourteen days and expires it at the deadline", () => {
    const version = new Date().toISOString();
    const expires = Date.now() + INVITE_DAYS * DAY_MS;
    const claims = { purpose: "invite", person, version, expires } as const;
    const link = signLink(claims, secret);
    expect(link).toMatch(/^[A-Za-z0-9_-]+~[A-Za-z0-9_-]+$/);
    expect(hashLink(link)).toHaveLength(64);
    vi.setSystemTime(expires - 1);
    expect(readLink(link, "invite", secret, Date.now())).toEqual(claims);
    vi.setSystemTime(expires);
    expect(readLink(link, "invite", secret, Date.now())).toBeNull();
  });

  it("rejects tampering, a different secret, and use for another purpose", () => {
    const link = signLink({ purpose: "connect", person, expires: Date.now() + 600_000 }, secret);
    expect(readLink(link.replace(/^./, "X"), "connect", secret, Date.now())).toBeNull();
    expect(readLink(link, "connect", "other-secret", Date.now())).toBeNull();
    expect(readLink(link, "alert", secret, Date.now())).toBeNull();
  });

  it("allows the recipient to unsubscribe from a prior email after its action link expires", () => {
    const link = signLink({ purpose: "unsubscribe", person }, secret);
    vi.setSystemTime(Date.now() + 90 * DAY_MS);
    expect(readLink(link, "unsubscribe", secret, Date.now())?.person).toBe(person);
  });
});
