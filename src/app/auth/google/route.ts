import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { chosenLocale, pageUrl } from "@/lib/auth/redirects";
import { TEST_USER_COOKIE, testAuthEnabled } from "@/lib/auth/test-mode";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ADMIN_INTENT_COOKIE, TEST_ADMIN_EMAIL } from "@/lib/auth/admin";

/**
 * "Continue with Google": a plain link to this route, so it works without JavaScript.
 * Supabase stores the PKCE verifier in a cookie and sends the visitor to Google;
 * Google returns to /auth/callback.
 */
export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const locale = chosenLocale(request.cookies);
  const forAdmin = searchParams.get("intent") === "admin";
  const entry = forAdmin ? "/admin" : "/login";
  const store = await cookies();
  if (forAdmin) {
    store.set(ADMIN_INTENT_COOKIE, "1", { httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === "https:", maxAge: 3600, path: "/" });
  } else if (store.has(ADMIN_INTENT_COOKIE)) {
    store.delete(ADMIN_INTENT_COOKIE);
  }

  if (testAuthEnabled(process.env, request.headers.get("host"))) {
    // End-to-end tests: pretend Google said yes for a fresh test user.
    store.set(TEST_USER_COOKIE, forAdmin ? TEST_ADMIN_EMAIL : `google-${randomUUID()}@example.test`, { path: "/", sameSite: "lax", httpOnly: true });
    return NextResponse.redirect(new URL("/auth/callback", origin));
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.redirect(pageUrl(origin, locale, entry, { error: "unavailable" }));

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${origin}/auth/callback`, skipBrowserRedirect: true },
  });
  if (error || !data.url) {
    console.error("[auth] Google sign-in could not start:", error?.message);
    return NextResponse.redirect(pageUrl(origin, locale, entry, { error: "unavailable" }));
  }
  return NextResponse.redirect(data.url);
}
