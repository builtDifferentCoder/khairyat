import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

const proof = z.object({ purpose: z.literal("check-in"), user: z.uuid(), checkin: z.uuid(), expires: z.number().int() });
const validity = 3 * 60 * 60_000;

function signature(payload: string, secret: string) {
  return createHmac("sha256", secret).update(payload).digest();
}

export function signPushCheckin(user: string, checkin: string, secret: string, now: number) {
  const payload = Buffer.from(JSON.stringify(proof.parse({ purpose: "check-in", user, checkin, expires: now + validity }))).toString("base64url");
  return `${payload}.${signature(payload, secret).toString("base64url")}`;
}

export function verifyPushCheckin(token: string, secret: string, now: number) {
  if (!secret || !/^[A-Za-z0-9_-]{1,768}\.[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const [payload, received] = token.split(".");
  const best = signature(payload, secret);
  const actual = Buffer.from(received, "base64url");
  if (actual.length !== best.length || !timingSafeEqual(actual, best)) return null;
  try {
    const parsed = proof.parse(JSON.parse(Buffer.from(payload, "base64url").toString()));
    return parsed.expires > now && parsed.expires <= now + validity ? parsed : null;
  } catch {
    return null;
  }
}
