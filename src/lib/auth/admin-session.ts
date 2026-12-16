import { createHmac, timingSafeEqual } from "node:crypto";
import { testAuthEnabled } from "./test-mode";

export const adminCookie = "khairyat-admin";
export const lifetime = 8 * 60 * 60;
type Config = { email: string; hash: string };

export function adminConfig(host: string | null): Config | null {
  const test = testAuthEnabled(process.env, host);
  const email = (test ? "owner-admin@example.test" : process.env.ADMIN_EMAIL)?.trim().toLowerCase();
  const hash = test ? process.env.E2E_ADMIN_HASH : process.env.ADMIN_PASSWORD_HASH;
  if (!email || !hash || !/^\$2[aby]\$(1[0-4])\$[./a-zA-Z0-9]{53}$/.test(hash)) return null;
  return { email, hash };
}

export function issueAdminSession(config: Config, now = Date.now()) {
  const expires = now + lifetime * 1000;
  const signature = createHmac("sha256", config.hash).update(JSON.stringify(["admin", config.email, expires])).digest("base64url");
  return expires + "." + signature;
}

export function validAdminSession(config: Config | null, value?: string, now = Date.now()) {
  if (!config || !value) return false;
  const expires = Number(value.split(".")[0]);
  if (!Number.isSafeInteger(expires) || expires <= now || expires > now + lifetime * 1000) return false;
  const expected = Buffer.from(issueAdminSession(config, expires - lifetime * 1000));
  const supplied = Buffer.from(value);
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}
