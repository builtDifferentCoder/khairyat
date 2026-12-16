import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { supabasePublicEnv, supabaseServiceKey } from "./config";

/**
 * A Supabase client that acts as the signed-in user (cookie session, row-level security applies).
 * Create one per request. Returns null when Supabase isn't configured.
 */
export async function createSupabaseServerClient(): Promise<SupabaseClient | null> {
  const env = supabasePublicEnv();
  if (!env) return null;
  const store = await cookies();
  return createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        try {
          for (const { name, value, options } of list) store.set(name, value, { ...options, httpOnly: true, secure: process.env.NODE_ENV === "production" || options.secure, sameSite: "lax" });
        } catch {
          // Called from a Server Component, where cookies are read-only. src/proxy.ts refreshes the session.
        }
      },
    },
  });
}

/**
 * Service-role client for the few server-only writes (creating the account row, the plan,
 * deleting the login). Bypasses row-level security: never expose it to the browser.
 */
export function createSupabaseAdminClient(): SupabaseClient | null {
  const env = supabasePublicEnv();
  const key = supabaseServiceKey();
  if (!env || !key) return null;
  return createClient(env.url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
