import type { EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { chosenLocale, pageUrl } from "@/lib/auth/redirects";
import { getSession, visitorCountry } from "@/lib/auth/session";
import { testAuthEnabled } from "@/lib/auth/test-mode";
import { ensureAccount } from "@/lib/dashboard/account";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const OTP_TYPES: ReadonlyArray<EmailOtpType> = ["email", "magiclink", "signup"];

/**
 * Where sign-in links land:
 *  - ?code=…              Google, or the default magic-link email (same browser, PKCE);
 *  - ?token_hash=…&type=… the magic-link email template from the setup notes (works on any device).
 * On success the account row is created on first sign-in, then the user goes to the dashboard.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const locale = chosenLocale(request.cookies);
  const toLogin = (error: string) => NextResponse.redirect(pageUrl(origin, locale, "/login", { error }));

  if (!testAuthEnabled(process.env, request.headers.get("host"))) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return toLogin("unavailable");

    const code = searchParams.get("code");
    const tokenHash = searchParams.get("token_hash");
    const type = searchParams.get("type") as EmailOtpType | null;
    let ok = false;
    if (code) {
      ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
    } else if (tokenHash && type && OTP_TYPES.includes(type)) {
      ok = !(await supabase.auth.verifyOtp({ type, token_hash: tokenHash })).error;
    }
    if (!ok) return toLogin("link");
  }

  const session = await getSession();
  if (!session) return toLogin("link");
  try {
    await ensureAccount(session.store, session.user, await visitorCountry(), session.now);
  } catch (error) {
    // The dashboard tries again and shows a friendly message if it still fails.
    console.error("[auth] Could not create the account row:", error);
  }
  return NextResponse.redirect(pageUrl(origin, locale, "/dashboard"));
}
