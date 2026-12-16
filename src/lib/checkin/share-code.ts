import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { DAY_MS, INVITE_DAYS } from "@/lib/notifications/links";

// Keep old links usable for a migration window, never as a permanent
// alternative to checking the signature. The database holds only the
// random lookup code and owner, not the new bearer credential.
export const legacyUntil = Date.parse("2027-01-01T00:00:00Z");
export const shareCode = z.string().regex(/^[2-9A-HJ-NP-Za-km-z]{8}(?:~[0-9]{5}~[A-Za-z0-9_-]{22})?$/);

function mac(code:string, owner:string, day:number, secret:string) {
  return createHmac("sha256",secret).update(["personal-invite",code,owner,day].join(":")).digest("base64url").slice(0,22);
}

export function issueShare(code:string, owner:string, now:number, secret = process.env.ALERT_SIGNING_SECRET) {
  if(!secret) throw new Error("Invite signing unavailable");
  const day = Math.floor(now / DAY_MS);
  return [code,day,mac(code,owner,day,secret)].join("~");
}

export function validShare(token:string, owner:string, now:number, secret = process.env.ALERT_SIGNING_SECRET) {
  if(!shareCode.safeParse(token).success) return false;
  const [code,date,signature]=token.split("~");
  if(!signature) return now < legacyUntil;
  const day = Number(date);
  if(!secret || day * DAY_MS > now || now >= (day + INVITE_DAYS) * DAY_MS) return false;
  return timingSafeEqual(Buffer.from(signature),Buffer.from(mac(code,owner,day,secret)));
}
