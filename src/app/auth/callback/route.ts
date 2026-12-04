import type { EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { hasAdminAccess } from "@/lib/admin/access";
import { chosenLocale, pageUrl, signedInPath } from "@/lib/auth/redirects";
import { TEST_USER_COOKIE, testAuthEnabled, testUserFromCookie } from "@/lib/auth/test-mode";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const OTP_TYPES: ReadonlyArray<EmailOtpType> = ["email", "magiclink", "signup"];

/**
 * Where sign-in links land:
 *  - ?code=…              Google, or the default magic-link email (same browser, PKCE);
 *  - ?token_hash=…&type=… the magic-link email template from the setup notes (works on any device).
 * On success, route the verified session to the appropriate dashboard.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const locale = chosenLocale(request.cookies);
  const toLogin = (error: string) => NextResponse.redirect(pageUrl(origin, locale, "/login", { error }));
  const toLanding = (isAdmin: boolean) => NextResponse.redirect(pageUrl(origin, locale, signedInPath(isAdmin)));

  if (testAuthEnabled(process.env, request.headers.get("host"))) {
    const user = testUserFromCookie(request.cookies.get(TEST_USER_COOKIE)?.value);
    if (!user) return toLogin("link");
    return toLanding(hasAdminAccess(user.email, process.env.E2E_ADMIN_OPS === "1"));
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return toLogin("unavailable");

  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const result = code ? await supabase.auth.exchangeCodeForSession(code)
    : tokenHash && type && OTP_TYPES.includes(type) ? await supabase.auth.verifyOtp({ type, token_hash: tokenHash })
      : null;
  if (!result || result.error || !result.data.session || !result.data.user?.email) return toLogin("link");

  const { user } = result.data;
  return toLanding(hasAdminAccess(user.email, Boolean(user.email_confirmed_at)));
}
