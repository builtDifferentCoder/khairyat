import { cookies, headers } from "next/headers";
import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { TEST_USER_COOKIE, testAuthEnabled, testUserFromCookie } from "./test-mode";

export type SessionUser = { id: string; email: string; emailVerified: boolean };

export const getSession = cache(async () => {
  const [requestHeaders, cookieStore] = await Promise.all([headers(), cookies()]);
  if (testAuthEnabled(process.env, requestHeaders.get("host"))) {
    const user = testUserFromCookie(cookieStore.get(TEST_USER_COOKIE)?.value);
    return user ? {
      user: { ...user, emailVerified: true },
      async signOut() { cookieStore.delete(TEST_USER_COOKIE); },
    } : null;
  }

  if (!cookieStore.getAll().some(({ name }) => name.startsWith("sb-"))) return null;
  const client = await createSupabaseServerClient();
  if (!client) return null;
  const { data, error } = await client.auth.getUser();
  if (error || !data.user?.email) return null;
  const { id, email, email_confirmed_at } = data.user;
  return {
    user: { id, email: email.toLowerCase(), emailVerified: Boolean(email_confirmed_at) },
    async signOut() {
      const { error } = await client.auth.signOut();
      if (error) throw error;
    },
  };
});
