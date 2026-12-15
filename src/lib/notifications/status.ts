import { createHmac, timingSafeEqual } from "node:crypto";
import type { Person } from "@/lib/checkin/types";

export function deliveryStatus(person: Person, test: boolean) {
  if (person.status !== "invited" || person.email === null) return null;
  if (!test && (!process.env.RESEND_API_KEY || !process.env.ALERT_SIGNING_SECRET)) return "failed";
  return person.delivery_status;
}

export function verifiedDelivery(headers: Headers, raw: string, secret: string, now: number) {
  const id = headers.get("svix-id");
  const time = headers.get("svix-timestamp");
  const signatures = headers.get("svix-signature");
  if (!id || !time || !signatures || !/^\d+$/.test(time) ||
      Math.abs(now / 1000 - Number(time)) > 300 || !secret.startsWith("whsec_")) return false;
  const key = Buffer.from(secret.slice(6), "base64");
  if (!key.length) return false;
  const expected = createHmac("sha256", key).update([id, time, raw].join(".")).digest();
  return signatures.split(" ").some(value => {
    if (!value.startsWith("v1,")) return false;
    const signature = Buffer.from(value.slice(3), "base64");
    return signature.length === expected.length && timingSafeEqual(signature, expected);
  });
}
