"use server";

import { randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { modeField, strongPassword, syntheticDomain, usernameField, type Outcome } from "@/lib/auth/account";
import { guard, accessBuckets } from "@/lib/auth/account-limits";
import { generateKey, hashKey, matchesKey } from "@/lib/auth/keys";
import { ownerAccount } from "@/lib/auth/owner";
import { getSession } from "@/lib/auth/session";
import { testAuthEnabled, TEST_USER_COOKIE } from "@/lib/auth/test-mode";
import { timeZone } from "@/lib/checkin/validation";
import { recordClubSignIn } from "@/lib/club/data";
import { supabasePublicEnv } from "@/lib/supabase/config";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";

const unavailable = { problem: "unavailable" } as const;
const provider = { problem: "provider" } as const;
const wrong = { problem: "wrong" } as const;

async function find(db: SupabaseClient, username: string) {
  const { data, error } = await db.from("profiles").select("user_id").eq("username", username).maybeSingle();
  if (error) throw new Error("Lookup failed");
  return data?.user_id as string | undefined;
}

export async function checkUsername(input: string) {
  const parsed = usernameField.safeParse(input);
  if (!parsed.success) return "invalid";
  try {
    const h = await headers();
    if (testAuthEnabled(process.env, h.get("host"))) return parsed.data === "taken" ? "taken" : "available";
    const db = createSupabaseAdminClient();
    if (!db) return "unavailable";
    if (await guard(db, h, "lookup", parsed.data)) return "limit";
    return await find(db, parsed.data) ? "taken" : "available";
  } catch { return "unavailable"; }
}

async function register(db: SupabaseClient, username: string, name: string, zone: string,
  password: string, googleId?: string): Promise<Outcome> {
  const id = googleId ?? randomUUID();
  const email = id + syntheticDomain;
  const key = googleId ? undefined : generateKey();
  const digest = key && await hashKey(key);
  if (!googleId) {
    const { data, error } = await db.auth.admin.createUser({ id, email, password, email_confirm: true });
    if (error || data.user?.id !== id) return unavailable;
  }
  const { error } = await db.from("profiles").insert({
    user_id: id, username, display_name: name, timezone: zone, paused_until: "infinity",
  });
  if (error) {
    if (!googleId) await db.auth.admin.deleteUser(id);
    return error.code === "23505" ? { problem: "taken" } : unavailable;
  }
  if (digest) {
    const stored = await db.from("account_keys").insert({ user_id: id, key_hash: digest });
    if (stored.error) {
      await db.auth.admin.deleteUser(id);
      return unavailable;
    }
    const client = await createSupabaseServerClient();
    const login = client && await client.auth.signInWithPassword({ email, password });
    if (!login || login.error) {
      await db.auth.admin.deleteUser(id);
      return login?.error?.code === "email_provider_disabled" ? provider : unavailable;
    }
  }
  return { next: "/setup/time", key, username };
}

async function credentials(db: SupabaseClient, id: string) {
  const { data, error } = await db.auth.admin.getUserById(id);
  return error ? null : data.user?.email;
}

// Only one request can claim the old hash. Don't change the password until the claim succeeds.
async function replaceKey(db: SupabaseClient, id: string, username: string, previous: string | null,
  newPassword?: string): Promise<Outcome> {
  const key = generateKey();
  const digest = await hashKey(key);
  const claim = previous
    ? db.from("account_keys").update({ changing: true }).eq("user_id", id).eq("key_hash", previous).eq("changing", false)
    : db.from("account_keys").insert({ user_id: id, key_hash: digest, changing: true });
  const { data, error } = await claim.select("user_id").maybeSingle();
  if (error || !data) return unavailable;
  if (newPassword) {
    const result = await db.auth.admin.updateUserById(id, { password: newPassword });
    if (result.error) {
      if (previous) await db.from("account_keys").update({ changing: false }).eq("user_id", id);
      else await db.from("account_keys").delete().eq("user_id", id);
      return unavailable;
    }
  }
  const saved = await db.from("account_keys").update({ changing: false, key_hash: digest })
    .eq("user_id", id).eq("changing", true).select("user_id").single();
  if (saved.error) return unavailable;
  return { next: previous && newPassword ? "/login" : "/settings", key, username };
}

export async function submitAccount(form: FormData): Promise<Outcome> {
  try {
    const mode = modeField.parse(form.get("mode"));
    const settings = mode === "rotate" || mode === "add";
    const creating = mode === "signup" || mode === "google";
    const owner = settings ? await ownerAccount() : null;
    if (settings && (!owner || owner.password !== (mode === "rotate"))) return unavailable;
    const parsed = usernameField.safeParse(settings ? owner?.username : form.get("username"));
    if (!parsed.success) return mode === "login" ? wrong : { problem: "invalid" };
    const username = parsed.data;
    const password = String(form.get("password") ?? "");
    const name = String(form.get("name") ?? "").trim();
    const zone = timeZone.safeParse(form.get("zone"));
    if (creating && (!name || name.length > 80 || !zone.success)) return { problem: "invalid" };
    if (["signup", "recover", "add"].includes(mode) && !strongPassword(password)) return { problem: "weak" };
    const h = await headers();
    const session = await getSession();
    if (Boolean(session) !== (settings || mode === "google")) return unavailable;
    if (testAuthEnabled(process.env, h.get("host"))) {
      const jar = await cookies();
      if (creating && username === "taken") return { problem: "taken" };
      if ((mode === "login" || mode === "rotate") && password !== "Example only!42") return wrong;
      if (mode === "recover" && !String(form.get("recovery")).startsWith("KHR-")) return { problem: "badKey" };
      if (mode === "login" || mode === "signup") jar.set(TEST_USER_COOKIE,
        (mode === "login" ? "audit-" : "") + randomUUID() + "@example.test", { httpOnly: true, path: "/" });
      if (mode !== "recover") jar.set("khairyat-e2e-owner", username + ":" + mode, { httpOnly: true, path: "/" });
      return { next: creating ? "/setup/time" : settings ? "/settings" : mode === "recover" ? "/login" : "/today",
        username, key: mode === "google" || mode === "login" ? undefined : generateKey() };
    }
    const db = createSupabaseAdminClient();
    const env = supabasePublicEnv();
    if (!db || !env) return unavailable;
    const limited = await guard(db, h, creating ? "create" : "access", username, String(form.get("cf-turnstile-response") ?? ""));
    if (limited) return limited;
    async function complete(result: Outcome) {
      if ("next" in result && !creating) {
        await db!.rpc("account_success", { p_buckets: accessBuckets(h, username) });
      }
      return result;
    }
    const id = await find(db, username);
    if (creating) {
      if (id) return { problem: "taken" };
      if (mode === "google" && (!session?.user.google || await ownerAccount())) return unavailable;
      return await register(db, username, name, zone.data!, password, session?.user.id);
    }
    if (settings && session?.user.id !== id) return unavailable;
    if (mode === "add") { // Google-only accounts have no current password.
      if (!id || !session?.user.google) return unavailable;
      return await complete(await replaceKey(db, id, username, null, password));
    }
    if (mode === "recover" || mode === "rotate") {
      const record = id && await db.from("account_keys").select("key_hash").eq("user_id", id).eq("changing", false).maybeSingle();
      const digest = record && record.data?.key_hash;
      if (mode === "recover") {
        if (!id || !digest || !await matchesKey(String(form.get("recovery")), digest)) return { problem: "badKey" };
        return await complete(await replaceKey(db, id, username, digest, password));
      }
      if (!id || !digest) return wrong;
      const email = await credentials(db, id);
      const verifier = createClient(env.url, env.anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
      if (!email || (await verifier.auth.signInWithPassword({ email, password })).error) return wrong;
      await verifier.auth.signOut({ scope: "local" });
      return await complete(await replaceKey(db, id, username, digest));
    }
    const client = await createSupabaseServerClient();
    if (!client) return unavailable;
    const email = id ? await credentials(db, id) : randomUUID() + syntheticDomain;
    if (!email) return wrong;
    const result = await client.auth.signInWithPassword({ email, password });
    if (result.error) return result.error.code === "email_provider_disabled" ? provider : wrong;
    if (!id || result.data.user?.id !== id) {
      await client.auth.signOut({ scope: "local" });
      return wrong;
    }
    await recordClubSignIn(id, result.data.user.last_sign_in_at, h).catch(() => undefined);
    return await complete({ next: "/today" });
  } catch { return unavailable; }
}
