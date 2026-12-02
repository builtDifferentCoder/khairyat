/** Supabase settings from the environment. Missing values disable sign-in gracefully. */
export function supabasePublicEnv(): { url: string; anonKey: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && anonKey ? { url, anonKey } : null;
}

/** Vercel's Supabase integration adds SUPABASE_SERVICE_ROLE_KEY; SUPABASE_SERVICE_KEY is accepted as an alias. */
export function supabaseServiceKey(): string | null {
  return process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY || null;
}
