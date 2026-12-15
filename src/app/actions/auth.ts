"use server";

import { getLocale } from "next-intl/server";
import { cookies, headers } from "next/headers";
import { redirect } from "@/i18n/navigation";
import { getSession } from "@/lib/auth/session";
import { testAuthEnabled } from "@/lib/auth/test-mode";
import { visibleEmail } from "@/lib/auth/account";
import { loginSchema, type LoginState } from "@/lib/auth/credentials";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { ADMIN_INTENT_COOKIE, resolveAdminRole } from "@/lib/auth/admin";

function origin(h: Headers): string {
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** Temporary admin-only link until the dedicated admin login ships. */
async function requestMagicLink(formData: FormData): Promise<LoginState> {
  const raw = String(formData.get("email") ?? "");
  const parsed = loginSchema.safeParse({ email: raw });
  if (!parsed.success || !visibleEmail(parsed.data.email)) return { status: "invalid", email: raw };
  const { email } = parsed.data;

  const h = await headers();
  // End-to-end tests: nothing is sent.
  if (testAuthEnabled(process.env, h.get("host"))) return { status: "sent", email };

  if (!await resolveAdminRole(createSupabaseAdminClient(), email)) return { status: "sent", email };
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    console.warn("[auth] NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY is not set; sign-in is disabled.");
    return { status: "error", problem: "unavailable", email };
  }
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false, emailRedirectTo: `${origin(h)}/auth/callback` },
  });
  if (error) {
    console.error("[auth] Magic link failed:", error.status);
    return { status: "error", problem: "send", email };
  }
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_INTENT_COOKIE, "1", { httpOnly: true, sameSite: "lax", secure: origin(h).startsWith("https:"), maxAge: 3600, path: "/" });
  return { status: "sent", email };
}

export async function sendAdminMagicLink(_prev: LoginState, formData: FormData): Promise<LoginState> {
  return requestMagicLink(formData);
}

export async function signOut(): Promise<"error"> {
  try {
    const session = await getSession();
    await session?.signOut();
  } catch {
    return "error";
  }
  return redirect({ href: "/", locale: await getLocale() });
}
