import { describe, expect, it } from "vitest";
import { createGhostKeyPair, decryptGhostMessage, deriveGhostKey, encryptGhostMessage, filterGhostMessage } from "@/lib/club/ghost-message";

describe("Ghost Room messages", () => {
  it.each([
    "+92 300 1234567", "+44 (0)20 7946 0958", "(415) 555-2671", "+55 11 91234-5678",
    "name@example.org", "https://example.com/buddy", "example.co.uk", "@my.handle", "WIRE  TRANSFER",
  ])("masks contact details and configured terms in %s", (text) => {
    expect(filterGhostMessage(`Try ${text} now`, ["wire transfer"])).toEqual({ display: "Try ••• now", warnings: true });
  });

  it("preserves times, calendar dates, and unblocked words", () => {
    const text = "Meet at 09:30 next time, on 2026-12-14. I snapped a photo.";
    expect(filterGhostMessage(text, ["snap"])).toEqual({ display: text, warnings: false });
  });

  it("uses private ephemeral keys and authenticates the room and sender", async () => {
    const [a, b] = await Promise.all([createGhostKeyPair(), createGhostKeyPair()]);
    expect(a.privateKey.extractable).toBe(false);
    const [sender, receiver] = await Promise.all([
      deriveGhostKey(a.privateKey, b.publicKey), deriveGhostKey(b.privateKey, a.publicKey),
    ]);
    const text = "I'm here, hi 🌙";
    const first = await encryptGhostMessage(sender, "room", "public-a", text);
    const second = await encryptGhostMessage(sender, "room", "public-a", text);
    expect(first.iv).not.toBe(second.iv);
    expect(first.ciphertext).not.toContain(text);
    await expect(decryptGhostMessage(receiver, "room", "public-a", first)).resolves.toBe(text);
    await expect(decryptGhostMessage(receiver, "other-room", "public-a", first)).rejects.toThrow();
    await expect(decryptGhostMessage(receiver, "room", "public-b", first)).rejects.toThrow();
  });
});
