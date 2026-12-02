import { cookies, headers } from "next/headers";
import { createMemoryStore } from "@/lib/dashboard/memory-store";
import { createSupabaseStore } from "@/lib/dashboard/supabase-store";
import type { DashboardStore } from "@/lib/dashboard/types";
import { COUNTRY_HEADER } from "@/lib/pricing";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { TEST_USER_COOKIE, testAuthEnabled, testNow, testUserFromCookie } from "./test-mode";

export type SessionUser = { id: string; email: string };

export type Session = {
  user: SessionUser;
  /** Reads and writes only this user's rows. */
  store: DashboardStore;
  /** "Now" for this request (fixed in end-to-end tests). */
  now: Date;
  signOut(): Promise<void>;
};

/**
 * The signed-in user for this request, or null. Server-only (Server Components,
 * Server Actions, Route Handlers). Reads cookies, so callers sit behind <Suspense>.
 */
export async function getSession(): Promise<Session | null> {
  const [headerList, cookieStore] = await Promise.all([headers(), cookies()]);
  const host = headerList.get("host");

  if (testAuthEnabled(process.env, host)) {
    const user = testUserFromCookie(cookieStore.get(TEST_USER_COOKIE)?.value);
    if (!user) return null;
    const now = testNow(process.env, host) ?? new Date();
    return {
      user,
      store: createMemoryStore(user, now),
      now,
      async signOut() {
        cookieStore.delete(TEST_USER_COOKIE);
      },
    };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user?.email) return null;
  const user = { id: data.user.id, email: data.user.email.toLowerCase() };
  return {
    user,
    store: createSupabaseStore(supabase, createSupabaseAdminClient(), user),
    now: new Date(),
    async signOut() {
      await supabase.auth.signOut();
    },
  };
}

/** Vercel's visitor country header (see lib/pricing). */
export async function visitorCountry(): Promise<string | null> {
  return (await headers()).get(COUNTRY_HEADER);
}
