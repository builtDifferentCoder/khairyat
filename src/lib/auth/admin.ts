import type { SupabaseClient } from "@supabase/supabase-js";
import { cache } from "react";
import { connection } from "next/server";
import { cookies, headers } from "next/headers";
import { getSession, type SessionUser } from "./session";
import { testAuthEnabled, testNow } from "./test-mode";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const ADMIN_INTENT_COOKIE = "khairyat-admin-sign-in";
export const TEST_ADMIN_EMAIL = "owner-admin@example.test";
export const TEST_STAFF_EMAIL = "staff-admin@example.test";
export type AdminRole = "owner" | "admin";

export function adminEmails(value = process.env.ADMIN_EMAILS ?? "") {
  return new Set(value.split(",").map((email) => email.trim().toLowerCase()).filter(Boolean));
}

export function testAdminRole(email: string): AdminRole | null {
  if (email === TEST_ADMIN_EMAIL) return "owner";
  return email === TEST_STAFF_EMAIL ? "admin" : null;
}

export async function resolveAdminRole(db: SupabaseClient | null, email: string): Promise<AdminRole | null> {
  const normalized = email.toLowerCase();
  if (adminEmails().has(normalized)) return "owner";
  if (!db) return null;
  const { data, error } = await db.from("admins").select("role,from_environment").eq("email", normalized).maybeSingle();
  if (error || !data || data.from_environment) return null;
  return data.role === "owner" || data.role === "admin" ? data.role : null;
}

export type AdminContext = {
  user: SessionUser;
  role: AdminRole;
  now: Date;
} & ({ test: true; db: null; testKey: string } | { test: false; db: SupabaseClient });

export const getAdminContext = cache(async (): Promise<AdminContext | null> => {
  await connection();
  const session = await getSession();
  if (!session?.user.emailVerified) return null;
  const user = session.user;
  const host = (await headers()).get("host");
  if (testAuthEnabled(process.env, host)) {
    const role = testAdminRole(user.email);
    const seed = (await cookies()).get("khairyat-e2e-admin")?.value ?? "default";
    return role ? { user, role, test: true, db: null, testKey: seed, now: testNow(process.env, host) ?? new Date() } : null;
  }
  const db = createSupabaseAdminClient();
  if (!db) return null;
  const role = await resolveAdminRole(db, user.email);
  if (!role) return null;
  return { user, role, db, test: false, now: new Date() };
});

export async function syncEnvironmentOwner(context: AdminContext) {
  if (context.test || !adminEmails().has(context.user.email)) return;
  const { error } = await context.db.from("admins").upsert({
    email: context.user.email, user_id: context.user.id, role: "owner", from_environment: true,
  }, { onConflict: "email" });
  if (error) throw error;
}
