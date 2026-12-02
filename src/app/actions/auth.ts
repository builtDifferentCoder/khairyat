"use server";

import { getLocale } from "next-intl/server";
import { headers } from "next/headers";
import { redirect } from "@/i18n/navigation";
import { getSession } from "@/lib/auth/session";
import { testAuthEnabled } from "@/lib/auth/test-mode";
import type { LoginState } from "@/lib/dashboard/form-state";
import { loginSchema } from "@/lib/dashboard/schemas";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function origin(h: Headers): string {
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** Emails a one-time sign-in link. New emails get an account on first sign-in. */
export async function sendMagicLink(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const raw = String(formData.get("email") ?? "");
  const parsed = loginSchema.safeParse({ email: raw });
  if (!parsed.success) return { status: "invalid", email: raw };
  const { email } = parsed.data;

  const h = await headers();
  // End-to-end tests: nothing is sent.
  if (testAuthEnabled(process.env, h.get("host"))) return { status: "sent", email };

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    console.warn("[auth] NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY is not set; sign-in is disabled.");
    return { status: "error", problem: "unavailable", email };
  }
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origin(h)}/auth/callback` },
  });
  if (error) {
    console.error("[auth] Magic link failed:", error.status, error.message);
    return { status: "error", problem: "send", email };
  }
  return { status: "sent", email };
}

export async function signOut(): Promise<"error"> {
  try {
    const session = await getSession();
    await session?.signOut();
  } catch (error) {
    console.error("[auth] Sign-out failed:", error);
    return "error";
  }
  return redirect({ href: "/", locale: await getLocale() });
}
