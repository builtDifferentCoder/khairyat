import { cookies, headers } from "next/headers";
import { cache } from "react";
import { createMemoryStore } from "@/lib/dashboard/memory-store";
import { createSupabaseStore } from "@/lib/dashboard/supabase-store";
import type { DashboardStore } from "@/lib/dashboard/types";
import { COUNTRY_HEADER } from "@/lib/pricing";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { TEST_USER_COOKIE, testAuthEnabled, testNow, testUserFromCookie } from "./test-mode";

export type SessionUser = { id: string; email: string; name?: string; avatarUrl?: string; phone?: string };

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

  if (!cookieStore.getAll().some(({ name }) => name.startsWith("sb-"))) return null;
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user?.email) return null;
  const metadata = data.user.user_metadata;
  const name = [metadata.full_name, metadata.name, metadata.given_name].find(
    (value): value is string => typeof value === "string" && Boolean(value.trim()),
  );
  const avatarUrl = [metadata.avatar_url, metadata.picture].find(
    (value): value is string => typeof value === "string" && URL.canParse(value) && new URL(value).protocol === "https:",
  );
  const phone = [data.user.phone, metadata.phone_number, metadata.phone].find(
    (value): value is string => typeof value === "string" && Boolean(value.trim()),
  );
  const user = { id: data.user.id, email: data.user.email.toLowerCase(), name: name?.trim(), avatarUrl, phone: phone?.trim() };
  return {
    user,
    store: createSupabaseStore(supabase, createSupabaseAdminClient(), user),
    now: new Date(),
    async signOut() {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    },
  };
}

/** Share the session lookup between the header and page content during one render. */
export const getPageSession = cache(getSession);

/** Vercel's visitor country header (see lib/pricing). */
export async function visitorCountry(): Promise<string | null> {
  return (await headers()).get(COUNTRY_HEADER);
}
