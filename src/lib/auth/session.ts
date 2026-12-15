import { cookies, headers } from "next/headers";
import { connection } from "next/server";
import { cache } from "react";
import { TEST_USER_COOKIE, testAuthEnabled, testUserFromCookie } from "./test-mode";

export type SessionUser = { id: string; email: string; emailVerified: boolean };

export const getIdentity = cache(async () => {
  const [requestHeaders, cookieStore] = await Promise.all([headers(), cookies()]);
  if (testAuthEnabled(process.env, requestHeaders.get("host"))) {
    return testUserFromCookie(cookieStore.get(TEST_USER_COOKIE)?.value);
  }
  if (!cookieStore.getAll().some(({ name }) => name.startsWith("sb-"))) return null;
  await connection();
  const { createSupabaseServerClient } = await import("@/lib/supabase/server");
  const client = await createSupabaseServerClient();
  if (!client) return null;
  const { data, error } = await client.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub || typeof claims.email !== "string") return null;
  return { id: claims.sub, email: claims.email.toLowerCase() };
});

export const getSession = cache(async () => {
  const [requestHeaders, cookieStore] = await Promise.all([headers(), cookies()]);
  if (testAuthEnabled(process.env, requestHeaders.get("host"))) {
    const delay = Number(cookieStore.get("khairyat-e2e-render-delay")?.value ?? 0);
    if (Number.isInteger(delay) && delay > 0 && delay <= 3_000) {
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
    const user = testUserFromCookie(cookieStore.get(TEST_USER_COOKIE)?.value);
    return user ? {
      user: { ...user, emailVerified: true, google: user.id.startsWith("test-google-"), name: "Hamza" },
      async signOut() { cookieStore.delete(TEST_USER_COOKIE); cookieStore.delete("khairyat-e2e-owner"); },
    } : null;
  }

  if (!cookieStore.getAll().some(({ name }) => name.startsWith("sb-"))) return null;
  await connection();
  const { createSupabaseServerClient } = await import("@/lib/supabase/server");
  const client = await createSupabaseServerClient();
  if (!client) return null;
  const { data, error } = await client.auth.getUser();
  if (error || !data.user?.email) return null;
  const { id, email, email_confirmed_at, banned_until } = data.user;
  if (banned_until && new Date(banned_until) > new Date()) return null;
  return {
    user: { id, email: email.toLowerCase(), emailVerified: Boolean(email_confirmed_at),
      google: data.user.app_metadata.provider === "google", name: String(data.user.user_metadata?.full_name ?? "").slice(0, 80) },
    async signOut() {
      const { error } = await client.auth.signOut();
      if (error) throw error;
    },
  };
});
