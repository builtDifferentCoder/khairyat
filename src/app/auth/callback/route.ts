import type { EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { chosenLocale, pageUrl } from "@/lib/auth/redirects";
import { TEST_USER_COOKIE, testAuthEnabled, testUserFromCookie } from "@/lib/auth/test-mode";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const OTP_TYPES: ReadonlyArray<EmailOtpType> = ["email", "magiclink", "signup"];

/**
 * Where sign-in links land:
 *  - ?code=…              Google, or the default magic-link email (same browser, PKCE);
 *  - ?token_hash=…&type=… the magic-link email template from the setup notes (works on any device).
 * On success the dashboard opens and loads or creates the account row.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const locale = chosenLocale(request.cookies);
  const toLogin = (error: string) => NextResponse.redirect(pageUrl(origin, locale, "/login", { error }));

  if (testAuthEnabled(process.env, request.headers.get("host"))) {
    if (!testUserFromCookie(request.cookies.get(TEST_USER_COOKIE)?.value)) return toLogin("link");
  } else {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return toLogin("unavailable");

    const code = searchParams.get("code");
    const tokenHash = searchParams.get("token_hash");
    const type = searchParams.get("type") as EmailOtpType | null;
    let ok = false;
    if (code) {
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      ok = !error && Boolean(data.session && data.user?.email);
    } else if (tokenHash && type && OTP_TYPES.includes(type)) {
      const { data, error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
      ok = !error && Boolean(data.session && data.user?.email);
    }
    if (!ok) return toLogin("link");
  }

  return NextResponse.redirect(pageUrl(origin, locale, "/dashboard"));
}
