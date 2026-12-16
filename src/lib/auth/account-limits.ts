import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Problem } from "./account";

export function bucket(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function accessBuckets(h: Headers, username: string) {
  return [bucket("access:ip:" + requestIp(h)), bucket("access:user:" + username)];
}

function requestIp(h: Headers) {
  return h.get("x-vercel-forwarded-for") ?? h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0] ?? "local";
}

export async function inviteAllowed(db:SupabaseClient, h:Headers, action:"open"|"accept"|"send"|"rotate", user?:string) {
  const {data,error}=await db.rpc("account_attempt",{p_bucket:bucket("invite:"+action+":"+(user ?? requestIp(h)))});
  return !error && typeof data === "number" && data <= (action === "open" ? 80 : 20);
}

export async function guard(db: SupabaseClient, h: Headers, scope: "lookup" | "create" | "access",
  username: string, token?: string): Promise<{ problem: Problem; siteKey?: string } | null> {
  const ip = requestIp(h);
  async function hit(key: string) {
    const { data, error } = await db.rpc("account_attempt", { p_bucket: bucket(scope + ":" + key) });
    if (error || typeof data !== "number") throw new Error("Limit unavailable");
    return data;
  }
  const network = await hit("ip:" + ip);
  if (network > (scope === "lookup" ? 80 : 30)) return { problem: "limit" };
  if (scope === "lookup") return null;
  const attempts = await hit("user:" + username);
  if (attempts > 12) return { problem: "limit" };
  if (scope !== "access" || Math.max(network, attempts) <= 3) return null;
  const siteKey = process.env.TURNSTILE_SITE_KEY;
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!siteKey || !secret) return process.env.NODE_ENV === "development" ? null : { problem: "unavailable" };
  if (token && token.length <= 2048) {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST", body: new URLSearchParams({ secret, response: token }), cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (response.ok && (await response.json()).success === true) return null;
  }
  return { problem: "challenge", siteKey };
}
