import { createHmac, timingSafeEqual } from "node:crypto";

export const uuidPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

export function secretMatches(actual: string | null, expected?: string) {
  if (!actual || !expected) return false;
  const a = Buffer.from(actual);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function verifySignature(body: Uint8Array, signature: string | null, secret?: string) {
  if (!secret) return false;
  return secretMatches(signature, `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`);
}

export function signAck(alertId: string, expires: number, secret: string) {
  const value = `${alertId}~${expires}`;
  return `${value}~${createHmac("sha256", secret).update(`khairyat:ack:${value}`).digest("base64url")}`;
}

export function verifyAck(token: string, now: Date, secret?: string) {
  if (!secret || token.length > 120) return null;
  const [id, expiry, signature, extra] = token.split("~");
  if (extra !== undefined || !uuidPattern.test(id) || !/^\d{10}$/.test(expiry ?? "") || !signature) return null;
  const expires = Number(expiry);
  if (expires <= Math.floor(now.getTime() / 1000) || !secretMatches(token, signAck(id, expires, secret))) return null;
  return id;
}
