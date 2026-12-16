import { authOrigin } from "@/lib/security";
import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { chosenLocale, pageUrl } from "@/lib/auth/redirects";
import { TEST_USER_COOKIE, testAuthEnabled } from "@/lib/auth/test-mode";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * "Continue with Google": a plain link to this route, so it works without JavaScript.
 * Supabase stores the PKCE verifier in a cookie and sends the visitor to Google;
 * Google returns to /auth/callback.
 */
export async function GET(request: NextRequest) {
  const origin = authOrigin(request.nextUrl.origin);
  const locale = chosenLocale(request.cookies);
  const entry = "/login";
  const store = await cookies();
  if (testAuthEnabled(process.env, request.headers.get("host"))) {
    // End-to-end tests: pretend Google said yes for a fresh test user.
    store.set(TEST_USER_COOKIE, `google-${randomUUID()}@example.test`, { path: "/", sameSite: "lax", httpOnly: true });
    return NextResponse.redirect(new URL("/auth/callback", origin));
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.redirect(pageUrl(origin, locale, entry, { error: "unavailable" }));

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${origin}/auth/callback`, skipBrowserRedirect: true },
  });
  if (error || !data.url) {
    console.error("[auth] Google sign-in could not start");
    return NextResponse.redirect(pageUrl(origin, locale, entry, { error: "unavailable" }));
  }
  return NextResponse.redirect(data.url);
}
