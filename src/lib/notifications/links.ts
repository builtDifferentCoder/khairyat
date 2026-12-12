import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

const person = z.uuid();
const deadline = z.number().int().positive();
const timed = { person, expires: deadline };
const claims = z.discriminatedUnion("purpose", [
  z.object({ purpose: z.literal("invite"), ...timed, version: z.iso.datetime({ offset: true }) }),
  z.object({ purpose: z.literal("connect"), ...timed }),
  z.object({ purpose: z.literal("alert"), ...timed, checkin: z.uuid() }),
  z.object({ purpose: z.literal("unsubscribe"), person }),
]);

export type LinkClaims = z.infer<typeof claims>;
export const CONNECT_COOKIE = "khairyat-connect";
export const DAY_MS = 86_400_000;
export const INVITE_DAYS = 14;

function signature(encoded: string, secret: string) {
  return createHmac("sha256", secret).update("khairyat-link:").update(encoded).digest();
}

export function signLink(payload: LinkClaims, secret: string) {
  if (!secret) throw new Error("Missing alert signing secret");
  const encoded = Buffer.from(JSON.stringify(claims.parse(payload))).toString("base64url");
  return `${encoded}~${signature(encoded, secret).toString("base64url")}`;
}

export function readLink<P extends LinkClaims["purpose"]>(token: string, purpose: P, secret: string, now: number) {
  const match = /^([A-Za-z0-9_-]{1,768})~([A-Za-z0-9_-]{43})$/.exec(token);
  if (!secret || !match) return null;
  const [, encoded, digest] = match;
  const signed = signature(encoded, secret);
  const incoming = Buffer.from(digest, "base64url");
  if (incoming.length !== signed.length || !timingSafeEqual(incoming, signed) || incoming.toString("base64url") !== digest) return null;
  try {
    const payload = claims.parse(JSON.parse(Buffer.from(encoded, "base64url").toString()));
    if (payload.purpose !== purpose || ("expires" in payload && payload.expires <= now)) return null;
    return payload as Extract<LinkClaims, { purpose: P }>;
  } catch {
    return null;
  }
}

export function hashLink(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
